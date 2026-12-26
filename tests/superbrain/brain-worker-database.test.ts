import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {beforeAll,beforeEach,afterAll,it,expect} from 'vitest';
function migration(name:string){const root=resolve('../childassist/supabase/migrations_archive');const files=readdirSync(root).filter(f=>f.endsWith('_'+name+'.sql'));expect(files).toHaveLength(1);return readFileSync(resolve(root,files[0]),'utf8');}
let db:PGlite;const owner='00000000-0000-4000-8000-000000000001',id='00000000-0000-4000-8000-000000000002';
const call=async(op:string,args:unknown={})=>(await db.query<{r:any}>('select public.gb_brain_job($1,$2) r',[op,args])).rows[0].r;
beforeAll(async()=>{db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create schema gb_private;grant usage on schema gb_private to service_role;create table gb_private.budget_reservations(id uuid primary key,category text,pending_receipt text,receipt text,actual_cents integer,billed_usd_micros bigint);
create table gb_founders(user_id uuid primary key);insert into gb_founders values('${owner}');
create table gb_control(id boolean primary key,paused boolean);insert into gb_control values(true,true);
create table gb_tasks(id uuid primary key,title text,status text);
create table gb_decisions(id uuid primary key,decision_key text unique,title text,proposal jsonb,state text,task_id uuid,note text);
create table gb_audit(actor_id uuid,entity_id uuid,event text,details jsonb);
grant usage on schema auth to authenticated;grant select on gb_founders to authenticated;
grant all on gb_founders,gb_control,gb_tasks,gb_decisions,gb_audit to service_role;`);
await db.exec(migration('superbrain_internal_worker'));
await db.exec(migration('superbrain_durable_ai_drafts'));});
beforeEach(async()=>{await db.exec('reset role;truncate gb_private.brain_drafts,gb_private.budget_reservations,gb_brain_jobs,gb_tasks,gb_decisions,gb_audit;update gb_control set paused=false;set role service_role;');});
afterAll(async()=>{await db.close();});
const enqueue=()=>call('enqueue',{id,key:'ai:test',owner_id:owner});
it('deduplicates jobs, grants one lease and honors the founder pause',async()=>{
 await enqueue();await enqueue();const a=await call('claim');expect(a.id).toBe(id);expect(await call('claim')).toEqual({idle:true});
 await db.exec('update gb_control set paused=true');expect(await call('claim')).toEqual({paused:true});
});
it('does not retry an expired generating lease or accept a stale result',async()=>{
 await enqueue();const j=await call('claim');await call('generating',{id,lease:j.lease});await db.exec(`update gb_brain_jobs set lease_until=now()-interval '1 second'`);
 expect(await call('claim')).toEqual({idle:true});expect((await db.query<any>('select status from gb_brain_jobs')).rows[0].status).toBe('uncertain');
 await expect(call('complete',{id,lease:j.lease,proposal:{}})).rejects.toThrow('lease');
});
it('atomically saves an internal draft/task and refuses duplicate completion',async()=>{
 await enqueue();const j=await call('claim');await call('generating',{id,lease:j.lease});const args={id,lease:j.lease,proposal:{id,key:'ai:test',title:'Prepared internal task',prepared_work:['Review'],evidence:[],prepared_artifacts:[{body:'Draft'}]}};
 expect((await call('complete',args)).status).toBe('succeeded');expect((await db.query<any>('select count(*)::int n from gb_tasks')).rows[0].n).toBe(1);await expect(call('complete',args)).rejects.toThrow('lease');
});
it('allows founder-owned reads while denying anonymous, other-user and authenticated mutation',async()=>{
 await enqueue();await db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${owner}';`);expect((await db.query('select * from gb_brain_jobs')).rows).toHaveLength(1);
 await db.exec(`set request.jwt.claim.sub='00000000-0000-4000-8000-000000000099'`);expect((await db.query('select * from gb_brain_jobs')).rows).toHaveLength(0);
 await expect(call('claim')).rejects.toThrow('permission denied');await db.exec('reset role;set role anon;');await expect(db.query('select * from gb_brain_jobs')).rejects.toThrow('permission denied');
});

it('preserves a founder decision when completion races an interactive run',async()=>{
 await enqueue();const j=await call('claim');await call('generating',{id,lease:j.lease});
 await db.query('insert into gb_decisions(id,decision_key,title,state) values($1,$2,$3,$4)',[id,'ai:test','Founder edited','dismissed']);
 await call('complete',{id,lease:j.lease,proposal:{id,key:'ai:test',title:'AI draft',prepared_work:[],evidence:[],prepared_artifacts:[]}});
 expect((await db.query<any>('select title,state from gb_decisions')).rows[0]).toEqual({title:'Founder edited',state:'dismissed'});
 expect((await db.query('select * from gb_tasks')).rows).toHaveLength(0);
});
it('rejects a malformed proposal without creating work',async()=>{
 await enqueue();const j=await call('claim');await call('generating',{id,lease:j.lease});
 await expect(call('complete',{id,lease:j.lease,proposal:{key:'ai:test',title:'Missing ID',prepared_work:[],evidence:[],prepared_artifacts:[]}})).rejects.toThrow('Validated');
 expect((await db.query('select * from gb_tasks')).rows).toHaveLength(0);
});

it('keeps a staged internal draft private until billing settles and recovers it without generation',async()=>{
 await enqueue();const j=await call('claim');await call('generating',{id,lease:j.lease});
 await db.exec(`reset role;insert into gb_private.budget_reservations(id,category,pending_receipt) values('${id}','ai','gateway:gen_draft');set role service_role;`);
 const proposal={id,key:'ai:test',title:'Recovered internal draft',prepared_work:['Review'],evidence:[],prepared_artifacts:[{body:'Private pending draft'}]};
 expect(await call('candidate',{id,lease:j.lease,provider_receipt:'gateway:gen_draft',proposal})).toMatchObject({staged:true});
 await expect(call('complete',{id,lease:j.lease,proposal})).rejects.toThrow('Verified billing');
 await call('uncertain',{id,lease:j.lease,reason:'Delayed invoice'});expect(await call('recover',{id})).toEqual({recovered:false});
 expect((await db.query('select * from gb_tasks')).rows).toHaveLength(0);
 await db.exec(`reset role;set role authenticated;`);await expect(db.query('select * from gb_private.brain_drafts')).rejects.toThrow('permission denied');
 await db.exec(`reset role;update gb_private.budget_reservations set receipt=pending_receipt,actual_cents=1,billed_usd_micros=649;set role service_role;`);
 expect(await call('recover',{id})).toMatchObject({recovered:true,status:'succeeded'});
 expect((await db.query('select * from gb_tasks')).rows).toHaveLength(1);expect((await db.query('select * from gb_private.brain_drafts')).rows).toHaveLength(0);
 expect(await call('recover',{id})).toEqual({recovered:false});
});
it('refuses staging against an unrecorded billing identifier',async()=>{
 await enqueue();const j=await call('claim');await call('generating',{id,lease:j.lease});
 await expect(call('candidate',{id,lease:j.lease,provider_receipt:'gateway:gen_unknown',proposal:{id,key:'ai:test',title:'Draft',prepared_work:[],evidence:[],prepared_artifacts:[]}})).rejects.toThrow('Recorded receipt');
 expect((await db.query('select * from gb_private.brain_drafts')).rows).toHaveLength(0);
});
