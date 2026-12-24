#!/usr/bin/env python3
"""Allowlisted, local-only WHAT IF evidence worker. No model-generated commands."""
import argparse
import datetime as dt
import fcntl
import json
import os
from pathlib import Path
import plistlib
import re
import signal
import stat
import subprocess
import sys
import tempfile
import time
import uuid

LABEL = "com.gobela.whatif-worker"
SUPPORT = Path.home() / "Library/Application Support/WHAT IF Worker"
PLIST = Path.home() / "Library/LaunchAgents" / (LABEL + ".plist")
REPO = "shuyangho-cloud/what-if"
GIT = "/usr/bin/git"
LAUNCH = "/bin/launchctl"
BRANCH = "local/whatif-worker"
BOARD = "docs/whatif/MASTER_CHECKLIST.md"
ACTIVE_CHILD = None
TASK_PATTERN = re.compile(r"^[a-z][a-z0-9-]{1,63}$")


class Blocked(Exception):
    pass


def utc():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def env():
    return {"HOME": str(Path.home()), "USER": Path.home().name, "PATH": "/usr/bin:/bin:/usr/sbin:/sbin",
            "LANG": "en_US.UTF-8", "GH_PROMPT_DISABLED": "1", "GIT_TERMINAL_PROMPT": "0"}


def atomic(path, value):
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as file:
        json.dump(value, file, indent=2, sort_keys=True)
        file.write("\n")
        file.flush()
        os.fsync(file.fileno())
        tmp = Path(file.name)
    tmp.replace(path)


def load(path):
    return json.loads(path.read_text())


def run(args, cwd, timeout=20, payload=None):
    return subprocess.run(
        args, cwd=cwd, env=env(), input=payload, capture_output=True,
        text=True, timeout=timeout, check=False,
    )


def must(args, cwd, failure, timeout=20, payload=None):
    result = run(args, cwd, timeout, payload)
    if result.returncode:
        raise Blocked(f"{failure} (exit {result.returncode})")
    return result.stdout


def git(root, *args):
    return must([GIT, *args], root, "Local Git check failed")


def record(root, event, **fields):
    path=root / "events.jsonl"
    if path.exists() and path.stat().st_size > 1_000_000:
        path.replace(root / "events.previous.jsonl")
    with path.open("a") as out:
        out.write(json.dumps({"time": utc(), "event": event, **fields}) + "\n")


def heartbeat(root, state, **data):
    atomic(root / "heartbeat.json", {"at": utc(), "state": state, **data})


def dashboard(root):
    config=load(root / "config.json")
    state=load(root / "state.json")
    control=load(root / "control.json")
    return {"control":control, "heartbeat":load(root / "heartbeat.json"),"queue":state,
            "workspace":str(root / "workspace"),"interval_seconds":config["interval"]}


def launcher_domain():
    return f"gui/{os.getuid()}"


def is_loaded(root):
    return run([LAUNCH,"print",f"{launcher_domain()}/{LABEL}"],root).returncode==0


def pause(root, reason):
    atomic(root / "control.json", {"mode":"paused","remaining":0,"reason":reason})
    record(root,"paused",reason=reason)


def lock(root):
    handle=(root/"worker.lock").open("a+")
    try:
        fcntl.flock(handle,fcntl.LOCK_EX|fcntl.LOCK_NB)
        return handle
    except BlockingIOError:
        handle.close()
        return None


def stop_child():
    if ACTIVE_CHILD is not None and ACTIVE_CHILD.poll() is None:
        try:
            os.killpg(ACTIVE_CHILD.pid, signal.SIGTERM)
            ACTIVE_CHILD.wait(timeout=3)
        except subprocess.TimeoutExpired:
            os.killpg(ACTIVE_CHILD.pid, signal.SIGKILL)
            ACTIVE_CHILD.wait(timeout=3)
        except ProcessLookupError:
            pass


def interrupted(signum, _frame):
    stop_child()
    raise KeyboardInterrupt(f"signal {signum}")


def issue_api(root, config, endpoint, *args, payload=None):
    raw=must([config["gh"],"api","--hostname","github.com",f"repos/{REPO}/{endpoint}",*args],
             root,"GitHub issue access unavailable",timeout=25,payload=payload)
    return json.loads(raw) if raw.strip() else None


def read_comments(root, config, number):
    pages=issue_api(root,config,f"issues/{number}/comments","--paginate","--slurp")
    if not isinstance(pages,list) or any(not isinstance(page,list) for page in pages):
        raise Blocked("GitHub comment pagination returned an unexpected shape")
    return [comment for page in pages for comment in page]


def master_status(workspace, body):
    local=dict(re.findall(r"^\| (\d{3}) \| .* \| ([A-Z ]+) \|$", (workspace/BOARD).read_text(),re.M))
    remote=re.findall(r"^\s*-\s*\[[ xX]\]\s*(\d{3})\s*—",body,re.M)
    expected=[f"{i:03d}" for i in range(1,117)]
    if sorted(local)!=expected or sorted(remote)!=expected:
        raise Blocked("Issue #1 and local checklist IDs do not reconcile")
    remote_checked=set(re.findall(r"^\s*-\s*\[[xX]\]\s*(\d{3})\s*—",body,re.M))
    local_checked={i for i,status in local.items() if status=="VERIFIED"}
    return local,{"local_verified":len(local_checked),"issue_checked":len(remote_checked),
                  "issue_only":sorted(remote_checked-local_checked),"local_only":sorted(local_checked-remote_checked)}


def reconcile(root, config, state):
    issue=issue_api(root,config,"issues/1","--jq","{body}")
    local,summary=master_status(root/"workspace",issue["body"])
    peers={}
    for number in (2,3,5):
        comments=read_comments(root,config,number)
        latest=None
        if comments:
            comment=comments[-1]
            scope=[]
            for line in (comment.get("body") or "").splitlines():
                if re.match(r"^\s*[-*]?\s*\**Checklist\b",line,re.I):
                    scope.extend(item for item in re.findall(r"\b\d{3}\b",line) if item in local)
            latest={"id":comment["id"],"updated_at":comment["updated_at"],"checklist_ids":sorted(set(scope))}
        peers[str(number)]=latest
    if peers!=state.get("peers") or summary!=state.get("checklist"):
        record(root,"reconciled",checklist=summary,handoffs=peers)
    state["peers"]=peers
    state["checklist"]=summary
    atomic(root/"state.json",state)
    if summary["issue_only"]:
        raise Blocked("Issue #1 contains checked items not verified in the local master checklist")
    return local


def marker(task, result):
    return f"<!-- whatif-local:{task['key']}:{result['run']} -->"


def deliver(root, config, task, result):
    tag=marker(task,result)
    # A retried delivery first checks for a receipt if the previous run lost the response.
    for comment in read_comments(root,config,4):
        if tag in (comment.get("body") or ""):
            return comment["html_url"]
    status=result["status"]
    checks=", ".join(f"`{x}`" for x in result.get("checked",[])) or "none"
    counts=result.get("checklist",{})
    body=(f"{tag}\n**Codex local worker · {result['ended']} UTC receipt**\n"
          f"- Checklist IDs: {', '.join(task['ids'])}. Task: `{task['key']}`. Status: **{status}**.\n"
          f"- Independent local checks: {checks}. No hosted or production test.\n"
          f"- Local-only evidence commit: `{result.get('commit','none')}`.\n"
          f"- Issue #1 reconciliation: {counts.get('local_verified',0)} local verified; "
          f"{counts.get('issue_checked',0)} issue checkboxes checked. No checklist promotion by the worker.\n"
          f"- Next action: {'select next bounded task' if status=='completed' else 'review blocker before resuming'}.\n")
    return issue_api(root,config,"issues/4/comments","-X","POST","--input","-",
                     payload=json.dumps({"body":body}))["html_url"]


def check_workspace(root):
    workspace=root/"workspace"
    if workspace.is_symlink() or Path(git(workspace,"rev-parse","--show-toplevel").strip()).resolve()!=workspace.resolve():
        raise Blocked("Worker checkout is not the isolated repository")
    if git(workspace,"branch","--show-current").strip()!=BRANCH or git(workspace,"remote").strip():
        raise Blocked("Unexpected branch or remote; worker must be local only")
    if git(workspace,"status","--porcelain").strip():
        raise Blocked("Isolated worktree has changes that require review")
    return workspace


def verify_inputs(workspace, task):
    snippets={}
    for name,expected in task["checks"].items():
        path=workspace/name
        if path.is_symlink() or not path.resolve().is_relative_to(workspace):
            raise Blocked("Unexpected evidence path")
        git(workspace,"ls-files","--error-unmatch","--",name)
        content=path.read_text()
        if expected not in content:
            raise Blocked("Expected audit evidence changed")
        snippets[name]=next(line.strip() for line in content.splitlines() if expected in line)[:300]
    return snippets


def codex_task(root, config, workspace, task, evidence):
    global ACTIVE_CHILD
    codex=config["codex"]
    auth=run([codex,"login","status"],workspace)
    if auth.returncode or "Logged in using ChatGPT" not in auth.stderr+auth.stdout:
        raise Blocked("Codex ChatGPT login is unavailable; the worker cannot use API keys")
    listing=must([codex,"mcp","list","--json"],workspace,"Could not inspect Codex tool settings")
    servers=json.loads(listing)
    names=list(servers) if isinstance(servers,dict) else [server["name"] for server in servers]
    if any(not re.fullmatch(r"[A-Za-z0-9_-]+",name) for name in names):
        raise Blocked("Unexpected MCP server name; review effective permissions")
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        temp=Path(tmp)
        schema=temp/"schema.json"
        output=temp/"answer.json"
        events=temp/"exec.jsonl"
        atomic(schema,{"type":"object","properties":{
            "finding":{"type":"string"},"limitation":{"type":"string"},"verdict":{"type":"string","enum":[task["verdict"]]}},
            "required":["finding","limitation","verdict"],"additionalProperties":False})
        prompt=("Produce a short WHAT IF development evidence note based only on the supplied checked excerpts. "
                "Return one concise finding and a distinct limitation, each under 300 characters. "
                "The test scope is local/synthetic. Do not infer a hosted release or use tools. "
                f"Checklist IDs: {', '.join(task['ids'])}. Required verdict: {task['verdict']}. "
                f"Evidence excerpts: {json.dumps(evidence)}")
        argv=[codex,"-a","never"]
        for name in names:
            argv+=["-c",f'mcp_servers.{name}={{command="/usr/bin/false",enabled=false}}']
        effective=json.loads(must([*argv,"mcp","list","--json"],workspace,"Could not verify disabled MCP servers"))
        if not isinstance(effective,list) or any(server.get("enabled",True) for server in effective):
            raise Blocked("Codex still has an enabled MCP server")
        argv+=["exec","--sandbox","read-only","--ephemeral","--web-search","disabled","--no-read-memories",
               "--no-subagents","--disable","apps","--disable","hooks","--disable","shell_tool",
               "--json","--output-schema",str(schema),"--output-last-message",str(output),"-"]
        with events.open("w") as stream:
            ACTIVE_CHILD=subprocess.Popen(argv,cwd=workspace,env=env(),stdin=subprocess.PIPE,
                                         stdout=stream,stderr=subprocess.DEVNULL,text=True,start_new_session=True)
            try:
                ACTIVE_CHILD.stdin.write(prompt)
                ACTIVE_CHILD.stdin.close()
                deadline=time.monotonic()+config["timeout"]
                while ACTIVE_CHILD.poll() is None:
                    if load(root/"control.json")["mode"]!="armed":
                        raise KeyboardInterrupt("worker paused")
                    if time.monotonic()>=deadline or events.stat().st_size>1_000_000:
                        raise Blocked("Codex execution exceeded its time or output limit")
                    time.sleep(.3)
                code=ACTIVE_CHILD.returncode
            finally:
                stop_child()
                ACTIVE_CHILD=None
        trace=[json.loads(line) for line in events.read_text().splitlines() if line.startswith("{")]
        if code or not output.exists():
            errors=" ".join(str(event.get("message","")) for event in trace if event.get("type") in {"error","turn.failed"})
            reason="Codex CLI execution failed"
            if re.search("quota|rate.limit|usage.limit|insufficient",errors,re.I):
                reason="Codex usage limit or quota reached"
            raise Blocked(f"{reason} (exit {code})")
        if not any(event.get("type")=="turn.completed" for event in trace):
            raise Blocked("Codex completed without a turn receipt")
        note=load(output)
        if set(note)!={"finding","limitation","verdict"} or note["verdict"]!=task["verdict"]:
            raise Blocked("Codex output failed the configured evidence schema")
        for key in ("finding","limitation"):
            if not isinstance(note[key],str) or not 10<=len(note[key].strip())<=300 or any(c in note[key] for c in "\r\n<>"):
                raise Blocked("Codex note has invalid length or markup")
        thread=next((event.get("thread_id") for event in trace if event.get("type")=="thread.started"),None)
        usage=next(event.get("usage",{}) for event in reversed(trace) if event.get("type")=="turn.completed")
        return note,thread,{key:value for key,value in usage.items() if type(value) is int}


def save_note(workspace, task, note, evidence):
    relative=Path("docs/whatif/worker-evidence")/(task["key"]+".md")
    path=workspace/relative
    if not path.resolve().is_relative_to(workspace) or path.exists():
        raise Blocked("Evidence output already exists or resolves outside checkout")
    path.parent.mkdir(exist_ok=True)
    path.write_text(f"# {task['key']}\n\n{note['finding']}\n\n**Limit:** {note['limitation']}\n\n"+
                    "Checked input paths:\n"+"".join(f"- `{name}`\n" for name in evidence))
    git(workspace,"diff","--check")
    git(workspace,"add","--",str(relative))
    if git(workspace,"diff","--cached","--name-only").splitlines()!=[str(relative)]:
        raise Blocked("Only one allowlisted evidence file may be committed")
    git(workspace,"diff","--cached","--check")
    git(workspace,"-c","user.name=WHAT IF local worker","-c","user.email=whatif-worker@users.noreply.github.com",
        "commit","-m",f"Record bounded evidence for {task['key']}")
    return str(relative),git(workspace,"rev-parse","HEAD").strip()


def flush(root, config, state, tasks):
    for key,result in state["results"].items():
        if result.get("github") or result["status"] not in {"completed","blocked"}:
            continue
        result["github"]=deliver(root,config,tasks[key],result)
        atomic(root/"state.json",state)
        record(root,"github_receipt",task=key,url=result["github"])


def select(tasks, results):
    for key,task in tasks.items():
        if results.get(key,{}).get("status") in {"completed","blocked"}:
            continue
        if all(results.get(dep,{}).get("status")=="completed" for dep in task["after"]):
            return task
    return None


def work(root):
    held=lock(root)
    if held is None:
        return
    with held:
        config=load(root/"config.json")
        state=load(root/"state.json")
        tasks={task["key"]:task for task in load(root/"tasks.json")}
        current=None
        if load(root/"control.json")["mode"]!="armed":
            heartbeat(root,"paused")
            return
        try:
            if state.get("inflight"):
                item=state["inflight"]
                workspace=check_workspace(root)
                head=git(workspace,"rev-parse","HEAD").strip()
                allowed=f"docs/whatif/worker-evidence/{item['key']}.md"
                if head!=item["base"]:
                    if git(workspace,"rev-parse","HEAD^").strip()!=item["base"] or git(workspace,"diff","--name-only",item["base"],head).splitlines()!=[allowed]:
                        raise Blocked("Interrupted run had unexpected changes; review worktree")
                    state["results"][item["key"]]={"status":"completed","run":item["run"],"ended":utc(),
                        "commit":head,"checked":list(verify_inputs(workspace,tasks[item["key"]])),
                        "files":[allowed],"checklist":state.get("checklist",{}),"recovered":True}
                    record(root,"recovered_commit",task=item["key"],commit=head)
                else:
                    record(root,"interrupted_retry_pending",task=item["key"])
                state["inflight"]=None
                atomic(root/"state.json",state)
            if state.get("retry_after",0)>time.time():
                heartbeat(root,"backoff",until=state["retry_after"])
                return
            heartbeat(root,"checking")
            local=reconcile(root,config,state)
            flush(root,config,state,tasks)
            while True:
                control=load(root/"control.json")
                if control["mode"]!="armed":
                    heartbeat(root,"paused")
                    return
                task=select(tasks,state["results"])
                if task is None:
                    pause(root,"No remaining eligible allowlisted tasks")
                    heartbeat(root,"paused",reason="queue exhausted")
                    return
                if not all(item in local for item in task["ids"]):
                    raise Blocked("Task references an unknown checklist ID")
                key=task["key"]
                if task.get("blocked"):
                    state["results"][key]={"status":"blocked","run":uuid.uuid4().hex,"ended":utc(),"checklist":state["checklist"]}
                    atomic(root/"state.json",state)
                    pause(root,task["blocked"])
                    heartbeat(root,"blocked",task=key,reason=task["blocked"])
                    flush(root,config,state,tasks)
                    return
                day=utc()[:10]
                state["daily"]={day:state["daily"].get(day,0)}
                if state.get("activation")!=control["activation"]:
                    state["activation"]=control["activation"]
                    state["activation_used"]=0
                if state["activation_used"]>=control["limit"] or state["daily"][day]>=config["daily"]:
                    pause(root,"Activation or daily Codex run limit reached")
                    heartbeat(root,"paused",reason="run limit")
                    return
                if state["attempts"].get(key,0)>=config["attempts"]:
                    raise Blocked("Task retry limit reached")
                workspace=check_workspace(root)
                evidence=verify_inputs(workspace,task)
                current={"key":key,"run":uuid.uuid4().hex,"base":git(workspace,"rev-parse","HEAD").strip(),"started":utc()}
                state["inflight"]=current
                state["attempts"][key]=state["attempts"].get(key,0)+1
                state["activation_used"]+=1
                state["daily"][day]+=1
                atomic(root/"state.json",state)
                record(root,"selected",task=key,run=current["run"],ids=task["ids"],base=current["base"])
                heartbeat(root,"running",task=key,run=current["run"])
                note,thread,usage=codex_task(root,config,workspace,task,evidence)
                check_workspace(root)
                relative,commit=save_note(workspace,task,note,evidence)
                result={"status":"completed","run":current["run"],"started":current["started"],"ended":utc(),
                        "commit":commit,"checked":list(evidence),"thread":thread,"usage":usage,
                        "files":[relative],"checklist":state["checklist"]}
                state["results"][key]=result
                state["inflight"]=None
                state["retry_after"]=0
                atomic(root/"state.json",state)
                record(root,"completed",task=key,**result)
                current=None
                flush(root,config,state,tasks)
        except KeyboardInterrupt:
            record(root,"interrupted",task=current["key"] if current else None)
            heartbeat(root,"interrupted")
        except (Blocked, subprocess.TimeoutExpired, OSError, ValueError, KeyError) as error:
            message=str(error) if isinstance(error,Blocked) else f"Worker guard stopped on {type(error).__name__}"
            if current:
                state["retry_after"]=time.time()+min(3600,900*2**(state["attempts"][current["key"]]-1))
            atomic(root/"state.json",state)
            record(root,"error",task=current["key"] if current else None,reason=message)
            pause(root,message)
            heartbeat(root,"blocked",reason=message,task=current["key"] if current else None)


def install(source, codex, gh):
    if SUPPORT.exists() or PLIST.exists():
        raise Blocked("Installation paths already exist")
    source=source.resolve()
    if git(source,"branch","--show-current").strip()!="review/whatif-module-preview":
        raise Blocked("Source must be the authorised GoBela WHAT IF review checkout")
    root=SUPPORT
    root.mkdir(mode=0o700)
    config={"codex":str(codex.resolve()),"gh":str(gh.resolve()),"daily":4,"attempts":2,"interval":900,"timeout":110}
    atomic(root/"config.json",config)
    atomic(root/"control.json",{"mode":"paused","remaining":0,"reason":"Installed paused"})
    atomic(root/"state.json",{"results":{},"attempts":{},"daily":{},"inflight":None})
    heartbeat(root,"paused",reason="Installed paused")
    base=Path(__file__).resolve().parent
    for name in ("worker.py","tasks.json"):
        dest=root/name
        dest.write_bytes((base/name).read_bytes())
        dest.chmod(0o600)
    must([GIT,"clone","--quiet","--no-hardlinks","--single-branch","--branch","review/whatif-module-preview",
          str(source),str(root/"workspace")],root,"Could not create isolated checkout",timeout=60)
    workspace=root/"workspace"
    git(workspace,"switch","-c",BRANCH)
    git(workspace,"remote","remove","origin")
    check_workspace(root)
    PLIST.parent.mkdir(parents=True,exist_ok=True)
    launcher={"Label":LABEL,"ProgramArguments":[sys.executable,str(root/"worker.py"),"run"],
              "WorkingDirectory":str(root),"RunAtLoad":True,"StartInterval":config["interval"],
              "StandardOutPath":str(root/"launchd.stdout.log"),"StandardErrorPath":str(root/"launchd.stderr.log")}
    with PLIST.open("xb") as plist:
        plistlib.dump(launcher,plist)
    PLIST.chmod(0o600)
    record(root,"installed",base=git(workspace,"rev-parse","HEAD").strip())


def main():
    os.umask(0o077)
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="command",required=True)
    setup=sub.add_parser("install")
    setup.add_argument("--source",type=Path,required=True)
    setup.add_argument("--codex",type=Path,required=True)
    setup.add_argument("--gh",type=Path,required=True)
    for command in ("start","stop","pause","status","run"):
        sub.add_parser(command)
    resume=sub.add_parser("resume")
    resume.add_argument("--tasks",type=int,choices=(1,2),required=True)
    resume.add_argument("--after-fix",action="store_true",help="Acknowledge a separately diagnosed startup fix; preserve attempt limits")
    args=parser.parse_args()
    root=SUPPORT
    if args.command=="install":
        install(args.source,args.codex,args.gh)
        print("Installed paused. Run start to load the user LaunchAgent.")
        return
    if not root.is_dir() or root.is_symlink() or stat.S_IMODE(root.stat().st_mode)!=0o700:
        raise Blocked("Worker installation directory is missing or has unsafe permissions")
    if args.command=="run":
        signal.signal(signal.SIGTERM,interrupted)
        work(root)
    elif args.command=="status":
        print(json.dumps({**dashboard(root),"scheduler_loaded":is_loaded(root)},indent=2))
    elif args.command=="pause":
        pause(root,"Paused manually")
    elif args.command=="stop":
        pause(root,"Stopped manually")
        if is_loaded(root):
            must([LAUNCH,"bootout",launcher_domain(),str(PLIST)],root,"LaunchAgent failed to stop")
        heartbeat(root,"stopped")
    elif args.command=="start":
        if not is_loaded(root):
            must([LAUNCH,"bootstrap",launcher_domain(),str(PLIST)],root,"LaunchAgent failed to load")
    elif args.command=="resume":
        if not is_loaded(root):
            raise Blocked("Load the LaunchAgent with start before resuming")
        held=lock(root)
        if held is None:
            raise Blocked("Worker is already active")
        with held:
            if args.after_fix:
                state=load(root/"state.json")
                state["retry_after"]=0
                atomic(root/"state.json",state)
                record(root,"operator_acknowledged_startup_fix")
            atomic(root/"control.json",{"mode":"armed","activation":uuid.uuid4().hex,"limit":args.tasks})
            record(root,"armed",task_limit=args.tasks)
        started=run([LAUNCH,"kickstart",f"{launcher_domain()}/{LABEL}"],root)
        if started.returncode:
            pause(root,"Could not start the LaunchAgent")
            raise Blocked("LaunchAgent failed to start")


if __name__=="__main__":
    try:
        main()
    except Blocked as error:
        print(str(error),file=sys.stderr)
        sys.exit(1)
