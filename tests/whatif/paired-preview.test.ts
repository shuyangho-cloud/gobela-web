import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, expect, it, vi } from 'vitest';
import { handlePreviewEvidence } from '@/lib/whatif/preview';

const checkout=process.env.WHATIF_TEST_WORKER_CHECKOUT;
const goBelaOrigin='https://gobela-preview.invalid';
const workerOrigin='https://whatif-staging.previewowner.chatgpt.site';
const authOrigin='https://abcdefghijklmnopqrst.supabase.co';
const membership='da723808-b25b-40cf-bf35-6902207c70be';
const allowed='synthetic-allowed-session';
const other='synthetic-other-session';
const machine='m'.repeat(43);

function fixtureDB(sql: DatabaseSync) {
  const prepare=(query:string)=>{
    const statement=sql.prepare(query);
    function bind(...args:SQLInputValue[]) {
      return {
        async first() { return statement.get(...args); },
        async all() { return {results:statement.all(...args)}; },
        async run() { return {meta:{changes:Number(statement.run(...args).changes)}}; }
      };
    }
    return {...bind(),bind};
  };
  return {prepare, async batch(items:Array<{run():Promise<unknown>}>){
    sql.exec('BEGIN');
    try {
      const results=[];
      for(const item of items) results.push(await item.run());
      sql.exec('COMMIT');
      return results;
    } catch(error) {sql.exec('ROLLBACK');throw error;}
  }};
}

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.unstubAllEnvs();});

it.skipIf(!checkout)('validates a Supabase session and consent before traversing the real WHAT IF Worker boundary',async()=>{
  if(!checkout)throw new Error('Paired Worker checkout required');
  const {default:worker}=await import(/* @vite-ignore */ pathToFileURL(join(checkout,'dist/server/index.js')).href);
  const sql=new DatabaseSync(':memory:');
  try {
    const migrations=join(checkout,'drizzle');
    for(const file of readdirSync(migrations).filter(name=>/^\d+.*\.sql$/.test(name)).sort())
      sql.exec(readFileSync(join(migrations,file),'utf8'));
    const source='https://learninglab.psych.purdue.edu/downloads/2011/2011_Karpicke_Blunt_Science.pdf';
    const oecd='https://www.oecd.org/en/publications/survey-of-adults-skills-2023-country-notes_ab4f6b8c-en/singapore_382e963a-en.html';
    vi.setSystemTime(new Date('2026-12-24T03:00:00.000Z'));
    const db=fixtureDB(sql);
    let graphUnavailable=false;
    const env={DB:{...db,prepare(query:string){
      if(graphUnavailable&&query.includes('JOIN possibility_nodes'))throw new Error('synthetic graph storage failure');
      return db.prepare(query);
    }},WHATIF_POSSIBILITY_GRAPH:'1',WHATIF_GOBELA_PREVIEW:'1',WHATIF_COLLECTIVE:'1',
      WHATIF_GOBELA_PREVIEW_ORIGIN:workerOrigin,WHATIF_GOBELA_EVIDENCE_TOKEN:machine};
    const callWorker=(path:string,owner:string,body?:unknown)=>worker.fetch(new Request(workerOrigin+path,{
      method:body?'POST':'GET',headers:{'Content-Type':'application/json','oai-authenticated-user-id':owner},
      body:body?JSON.stringify(body):undefined
    }),env);
    async function researchCall(name:string,args:unknown){
      const response=await callWorker('/mcp','synthetic-researcher',{
        jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}
      });
      const {result}=await response.json();
      expect(result.isError).not.toBe(true);
      return JSON.parse(result.content[0].text);
    }
    const items=[
      {url:source,title:'Retrieval practice',source:'Science',category:'Research',region:'Global',
        published_at:'2011-02-11T00:00:00.000Z',summary:'Controlled experiments compared retrieval with concept mapping.',kind:'peer-reviewed'},
      {url:oecd,title:'Adult skills in Singapore',source:'OECD',category:'Research',region:'Singapore',
        published_at:'2024-12-10T00:00:00.000Z',summary:'An adult skills survey reported associations between measured skills and employment outcomes.',kind:'official'}
    ];
    expect((await researchCall('whatif_ingest',{items})).verified.map((item:{url:string})=>item.url)).toEqual([source,oecd]);
    const receipt=await researchCall('whatif_research',{});
    expect(receipt.possibility.saved).toBe(2);
    expect(receipt.collective.saved).toBe(1);
    expect((await researchCall('whatif_research',{})).possibility.saved).toBe(0);

    vi.stubEnv('VERCEL_ENV','preview');
    vi.stubEnv('GOBELA_WHATIF_PREVIEW','1');
    vi.stubEnv('GOBELA_WHATIF_PREVIEW_AUTH_ORIGIN',authOrigin);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL',authOrigin);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY','synthetic-public-key');
    vi.stubEnv('GOBELA_WHATIF_PREVIEW_USERS',membership);
    vi.stubEnv('WHATIF_PREVIEW_ORIGIN',workerOrigin);
    vi.stubEnv('WHATIF_PREVIEW_EVIDENCE_TOKEN',machine);
    const upstream:Array<{authorization:string|null;body:string;headers:string[]}>=[];
    vi.stubGlobal('fetch', async (input:RequestInfo|URL,init?:RequestInit)=>{
      const request=new Request(input,init);
      const url=new URL(request.url);
      if(url.origin===authOrigin&&url.pathname==='/auth/v1/user'){
        const session=request.headers.get('Authorization');
        if(session===`Bearer ${allowed}`)return Response.json({id:membership,app_metadata:{},user_metadata:{},is_anonymous:false});
        if(session===`Bearer ${other}`)return Response.json({id:'81765635-609e-4d7b-a7eb-7fa6472f7bad',app_metadata:{},user_metadata:{},is_anonymous:false});
        return Response.json({message:'Session revoked'},{status:401});
      }
      if(url.origin===workerOrigin){
        upstream.push({authorization:request.headers.get('Authorization'),body:await request.clone().text(),headers:[...request.headers.keys()]});
        return worker.fetch(request,env);
      }
      throw new Error('Unexpected external request');
    });
    const lookup=(token:string,consent:boolean,topic='learning-skills')=>handlePreviewEvidence(new Request(goBelaOrigin+'/api/whatif/evidence',{
      method:'POST',headers:{Origin:goBelaOrigin,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
      body:JSON.stringify({topic,consent})
    }));
    expect((await lookup('revoked',true)).status).toBe(401);
    expect((await lookup(other,true)).status).toBe(403);
    expect((await lookup(allowed,false)).status).toBe(400);
    expect(upstream).toHaveLength(0);
    const answer=await lookup(allowed,true);
    expect(answer.status).toBe(200);
    expect(await answer.json()).toMatchObject({evidence:[{review:'supported',sources:[{url:source,stance:'supports'}]}]});
    expect(upstream).toEqual([{authorization:`Bearer ${machine}`,body:'{"topic":"learning-skills"}',headers:['authorization','content-type']}]);
    const career=await lookup(allowed,true,'career-paths');
    expect(await career.json()).toMatchObject({evidence:[{review:'association',sources:[{url:oecd,stance:'supports'}]}]});
    // The test observer uses an isolated owner API, not the GoBela bridge.
    const proposal=(await (await callWorker('/api/possibility/evidence','synthetic-observer',{
      query:'Singapore adult skills employment training',region:'Singapore'
    })).json()).proposals[0];
    expect(proposal.provenance.relationship.id).toBe('singapore-adult-skills');
    const outcome=await callWorker('/api/possibility/outcomes','synthetic-observer',{
      id:proposal.id,version:proposal.version,revision:0,decision:'tried',accessibility:'inaccessible',
      progress:'no_change',barrier:'circumstance',consent:true
    });
    expect(outcome.status).toBe(200);
    expect(await (await callWorker('/api/possibility/outcomes','synthetic-observer')).json())
      .toMatchObject({observations:[{edge_id:'singapore-adult-skills',progress:'no_change'}]});
    expect(await (await callWorker('/api/possibility/outcomes','different-synthetic-observer')).json())
      .toEqual({observations:[]});
    const afterFeedback=await lookup(allowed,true,'career-paths');
    expect(await afterFeedback.text()).not.toMatch(/no_change|synthetic-observer/);
    graphUnavailable=true;
    const unavailable=await lookup(allowed,true,'career-paths');
    expect(unavailable.status).toBe(503);
    expect(await unavailable.json()).toEqual({error:'Research preview unavailable.'});
    graphUnavailable=false;
    const recovered=await lookup(allowed,true,'career-paths');
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toMatchObject({evidence:[{sources:[{url:oecd}]}]});
    env.WHATIF_GOBELA_PREVIEW='0';
    expect((await lookup(allowed,true)).status).toBe(503);
  } finally { sql.close(); }
});
