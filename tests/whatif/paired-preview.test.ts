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

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});

it.skipIf(!checkout)('validates a Supabase session and consent before traversing the real WHAT IF Worker boundary',async()=>{
  if(!checkout)throw new Error('Paired Worker checkout required');
  const {default:worker}=await import(/* @vite-ignore */ pathToFileURL(join(checkout,'dist/server/index.js')).href);
  const sql=new DatabaseSync(':memory:');
  try {
    const migrations=join(checkout,'drizzle');
    for(const file of readdirSync(migrations).filter(name=>/^\d+.*\.sql$/.test(name)).sort())
      sql.exec(readFileSync(join(migrations,file),'utf8'));
    const source='https://learninglab.psych.purdue.edu/downloads/2011/2011_Karpicke_Blunt_Science.pdf';
    sql.prepare('INSERT INTO world_intelligence(url,title,source,category,region,published_at,received_at,summary,kind) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(source,'Retrieval practice','Science','Research','Global','2011-02-11T00:00:00.000Z','2026-12-24','Published retrieval experiment.','peer-reviewed');
    const env={DB:fixtureDB(sql),WHATIF_POSSIBILITY_GRAPH:'1',WHATIF_GOBELA_PREVIEW:'1',
      WHATIF_GOBELA_PREVIEW_ORIGIN:workerOrigin,WHATIF_GOBELA_EVIDENCE_TOKEN:machine};
    const job=await worker.fetch(new Request(workerOrigin+'/mcp',{method:'POST',headers:{
      'Content-Type':'application/json','oai-authenticated-user-id':'synthetic-researcher'
    },body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'whatif_research',arguments:{}}})}),env);
    const receipt=JSON.parse((await job.json()).result.content[0].text);
    expect(receipt.possibility.saved).toBe(1);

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
    const lookup=(token:string,consent:boolean)=>handlePreviewEvidence(new Request(goBelaOrigin+'/api/whatif/evidence',{
      method:'POST',headers:{Origin:goBelaOrigin,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
      body:JSON.stringify({topic:'learning-skills',consent})
    }));
    expect((await lookup('revoked',true)).status).toBe(401);
    expect((await lookup(other,true)).status).toBe(403);
    expect((await lookup(allowed,false)).status).toBe(400);
    expect(upstream).toHaveLength(0);
    const answer=await lookup(allowed,true);
    expect(answer.status).toBe(200);
    expect(await answer.json()).toMatchObject({evidence:[{review:'supported',sources:[{url:source,stance:'supports'}]}]});
    expect(upstream).toEqual([{authorization:`Bearer ${machine}`,body:'{"topic":"learning-skills"}',headers:['authorization','content-type']}]);
    env.WHATIF_GOBELA_PREVIEW='0';
    expect((await lookup(allowed,true)).status).toBe(503);
  } finally { sql.close(); }
});
