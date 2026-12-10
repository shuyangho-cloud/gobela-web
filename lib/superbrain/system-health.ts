import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createClient} from '@supabase/supabase-js';
export type HealthJob={id:string;status:string;phase:string;attempts:number;blocker:string;updated_at:string;lease_until?:string|null;result?:{recovered?:boolean;reused?:boolean}};
export type RecoveryEvent={event:string;created_at:string;details:{checked?:number;recovered?:number;unresolved?:number;paused?:boolean}};
export function summarizeHealth(jobs:HealthJob[],paused:boolean,enabled:boolean,now=Date.now(),recovery_history:RecoveryEvent[]=[]){
 const success=jobs.find(j=>j.status==='succeeded'),last=success?Date.parse(success.updated_at):NaN;
 const stale=!Number.isFinite(last)||last>now+60000||now-last>26*3600000;
 const problems=jobs.filter(j=>['blocked','uncertain'].includes(j.status)||(j.status==='running'&&(!j.lease_until||!Number.isFinite(Date.parse(j.lease_until))||Date.parse(j.lease_until)<=now)));
 return {recovery_history,checked_at:new Date(now).toISOString(),state:paused?'paused':!enabled?'disabled':stale||problems.length?'attention':'operating',worker_enabled:enabled,paused,last_success_at:success?.updated_at??null,worker_stale:stale,issues:problems.map(j=>({id:j.id,status:j.status,phase:j.phase,attempts:j.attempts,message:j.blocker||'Expired worker lease; the scheduled worker will inspect it without blindly repeating generation.'})),recent_jobs:jobs.map(({result,...j})=>({...j,recovered:result?.recovered===true,reused:result?.reused===true})),coverage:'Latest 20 internal jobs only. Public uptime checks run independently; this does not certify external publishing, mobile delivery or full billing.'};
}
export async function readSystemHealth(db:SupabaseClient,enabled:boolean,ownerId:string){
 const [jobs,control,history]=await Promise.all([db.from('gb_brain_jobs').select('id,status,phase,attempts,blocker,updated_at,lease_until,result').order('updated_at',{ascending:false}).limit(20).abortSignal(AbortSignal.timeout(5000)),db.from('gb_control').select('paused').abortSignal(AbortSignal.timeout(5000)).single(),db.from('gb_audit').select('event,details,created_at').eq('actor_id',ownerId).in('event',['system_recovery_requested','system_recovery_completed','system_recovery_failed']).order('created_at',{ascending:false}).limit(20).abortSignal(AbortSignal.timeout(5000))]);
 if(jobs.error||control.error||history.error)throw new Error('Health inventory unavailable');
 return summarizeHealth(jobs.data??[],control.data.paused,enabled,Date.now(),history.data??[]);
}
/** Existing guarded SQL only: completes saved drafts with settled billing, never generates. */
export async function recoverSavedDrafts(db:SupabaseClient,ownerId?:string){
 const control=await db.from('gb_control').select('paused').abortSignal(AbortSignal.timeout(5000)).single();
 if(control.error)throw new Error('Stop state unavailable');
 if(control.data.paused)return {paused:true,checked:0,recovered:0,unresolved:0,generation_attempted:false as const};
 let query=db.from('gb_brain_jobs').select('id').eq('status','uncertain').order('created_at').limit(ownerId?5:10);
 if(ownerId)query=query.eq('owner_id',ownerId);
 const rows=await query.abortSignal(AbortSignal.timeout(5000));if(rows.error)throw new Error('Recovery inventory unavailable');
 let recovered=0;for(const row of rows.data??[]){const r=await db.rpc('gb_brain_job',{op:'recover',args:{id:row.id}}).abortSignal(AbortSignal.timeout(5000));if(r.error)throw new Error('Recovery checkpoint unavailable');if(r.data?.recovered===true)recovered++;}
 return {paused:false,checked:rows.data?.length??0,recovered,unresolved:(rows.data?.length??0)-recovered,generation_attempted:false as const};
}
export function recoveryClient(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new Error('Recovery configuration unavailable');return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});}

export async function founderRecovery(ownerId:string,db:SupabaseClient=recoveryClient()){
 const entity_id=randomUUID();
 const record=async(event:string,details:Record<string,unknown>)=>{const result=await db.from('gb_audit').insert({actor_id:ownerId,entity_id,event,details}).abortSignal(AbortSignal.timeout(5000));if(result.error)throw new Error('Recovery receipt unavailable');};
 await record('system_recovery_requested',{generation_attempted:false});
 try{const result=await recoverSavedDrafts(db,ownerId);await record('system_recovery_completed',result);return result;}
 catch{await record('system_recovery_failed',{generation_attempted:false,holds_preserved:true}).catch(()=>undefined);throw new Error('Recovery incomplete; inspect receipts before retry');}
}
