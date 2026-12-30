import {PGlite} from '@electric-sql/pglite';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {expect,it} from 'vitest';
import {founderBrief,stableWorkId} from '../../lib/superbrain/founder-brain';
import {replacementTitle} from '../../lib/superbrain/campaign-replacement';

it('persists the daily review through a real database reopen without duplicate tasks or channel actions',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'gobela-daily-workflow-'));
 let db:PGlite|undefined;
 const founder='11111111-1111-4111-8111-111111111111',parent='22222222-2222-4222-8222-222222222222';
 const identity=async(id:string)=>db!.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${id}';`);
 try{
  db=new PGlite(dir);
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;alter default privileges in schema public grant all on tables to anon,authenticated;insert into auth.users values('${founder}'),('${parent}');`);
  for(const file of ['20261023041139_gobela_superbrain.sql','20261023185320_superbrain_decision_memory.sql'])await db.exec(await readFile(resolve('../childassist/supabase/migrations',file),'utf8'));
  await db.exec(`insert into public.gb_founders values('${founder}')`);
  await identity(founder);
  const controlBefore=(await db.query('select paused,execution_enabled,daily_budget_cents from public.gb_control')).rows;
  const source=founderBrief({}).priorities.find(p=>p.kind==='organic-production')!;
  const key='ai:synthetic-daily-workflow-review',id=stableWorkId(key);
  const original=[{title:'Campaign caption',body:'This family visited a programme. Discover gobela.sg.',status:'Unverified AI draft'},{title:'Shot-by-shot storyboard',body:'Mother closes a notebook. Father packs a backpack. Daughter catches a ball.',status:'Unverified AI draft'}];
  const proposal={...source,key,id,kind:'ai-preparation',prepared_artifacts:original};
  for(let i=0;i<2;i++)await db.query("select public.gb_record_brain_decision($1::jsonb,'prepare','Synthetic workflow acceptance; not publication approval')",[JSON.stringify(proposal)]);
  const rows=(await db.query<Record<string,any>>('select * from public.gb_decisions where id=$1',[id])).rows;
  const today=founderBrief({decisions:rows});
  expect(today.history[0].artifacts.at(-1)?.title).toBe(replacementTitle);
  expect(today.history[0].artifacts.at(-1)?.body).toContain('Next action:');
  expect((await db.query('select count(*)::int n from public.gb_tasks where id=$1',[id])).rows).toEqual([{n:1}]);
  await db.close();db=undefined;
  // Reopen from disk, with a fresh connection and fresh authenticated identity.
  db=new PGlite(dir);await identity(founder);
  const reopened=(await db.query('select * from public.gb_decisions where id=$1',[id])).rows as any[];
  expect(reopened).toHaveLength(1);expect(reopened[0].state).toBe('prepared');
  expect(reopened[0].proposal.prepared_artifacts).toEqual(original);
  expect(reopened[0].note).toContain('not publication approval');
  expect(founderBrief({decisions:reopened}).history[0].artifacts.at(-1)?.title).toBe(replacementTitle);
  expect((await db.query('select count(*)::int n from public.gb_actions')).rows).toEqual([{n:0}]);
  expect((await db.query('select paused,execution_enabled,daily_budget_cents from public.gb_control')).rows).toEqual(controlBefore);
  await identity(parent);expect((await db.query('select * from public.gb_decisions')).rows).toEqual([]);
  await expect(db.query("select public.gb_record_brain_decision($1::jsonb,'prepare')",[JSON.stringify(proposal)])).rejects.toThrow('Founder required');
 }finally{if(db)await db.close();await rm(dir,{recursive:true,force:true});}
},120000);
