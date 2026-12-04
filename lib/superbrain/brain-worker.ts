import {createClient} from '@supabase/supabase-js';
import {businessContext} from './business-context';
import {founderBrief,type FounderBrief,type Priority} from './founder-brain';
import {reasonFounder,reasoningInput} from './founder-reasoning';
import {parseAiCostContract,configuredGatewayContract,gatewayFundingReady,type AiCostContract} from './paid-ai';
type Job={id:string;job_key:string;owner_id:string;lease:string;status:string;phase:string};
type Dependencies={context:()=>Promise<{brief:FounderBrief;actor:string;saved?:unknown}>;operation:(op:string,args:Record<string,unknown>)=>Promise<any>;reason:(b:FounderBrief,actor:string,stageDraft?:(proposal:Priority,receipt:string)=>Promise<void>,onRejected?:(reason:string)=>void)=>Promise<Priority|undefined>;ready:()=>boolean|Promise<boolean>};
/** One bounded durable job per invocation. No polling, provider retry or external channel tools. */
export async function workerTick(deps:Dependencies){
 const context=await deps.context();
 if(!context.brief.priorities.length)return {state:'idle',reason:'No internal work in the assigned scope'};
 const request=reasoningInput(context.brief);
 await deps.operation('enqueue',{id:request.id,key:request.key,owner_id:context.actor});
 const job:Job&{idle?:boolean;paused?:boolean}=await deps.operation('claim',{});
 if(job.idle||job.paused)return {state:job.paused?'paused':'idle'};
 const lease={id:job.id,lease:job.lease};
 if(job.job_key!==request.key){await deps.operation('superseded',lease);return {state:'superseded',job_id:job.id};}
 if(context.saved){await deps.operation('reuse',lease);return {state:'reused',job_id:job.id};}
 if(!await deps.ready()){await deps.operation('blocked',{...lease,reason:'AI configuration, Gateway funding, account privacy, pricing evidence or budget activation requires verification'});return {state:'blocked',job_id:job.id};}
 await deps.operation('generating',lease);// Persist before any possible paid call.
 try{
  let rejection:string|undefined;
  const proposal=await deps.reason(context.brief,context.actor,async(proposal,receipt)=>{await deps.operation('candidate',{...lease,proposal,provider_receipt:receipt});},reason=>{rejection=reason;});
  if(!proposal){await deps.operation('uncertain',{...lease,reason:rejection?`Draft rejected: ${rejection}. Check billing; no automatic regeneration.`:'No verified model draft returned; inspect provider receipt and budget hold before retry'});return {state:'uncertain',job_id:job.id};}
  await deps.operation('complete',{...lease,proposal});
  return {state:'prepared',job_id:job.id,internal_work_only:true};
 }catch{
  await deps.operation('uncertain',{...lease,reason:'Worker interrupted after generation checkpoint; no automatic provider retry'}).catch(()=>undefined);
  return {state:'uncertain',job_id:job.id};
 }
}
export function workerAiReady(env:NodeJS.ProcessEnv=process.env,now=Date.now()){
 if(env.SUPERBRAIN_AI_ENABLED!=='true'||!parseAiCostContract(env.SUPERBRAIN_AI_COST_CONTRACT,env.SUPERBRAIN_AI_MODEL,now))return false;
 if(env.SUPERBRAIN_AI_TRANSPORT==='openai-direct')return !!env.OPENAI_API_KEY&&!!env.SUPERBRAIN_OPENAI_PRIVACY_EVIDENCE&&Date.parse(env.SUPERBRAIN_OPENAI_ZDR_VERIFIED_UNTIL??'')>now&&!!env.SUPERBRAIN_OPENAI_DIRECT_PRICING;
 return !env.SUPERBRAIN_AI_TRANSPORT||env.SUPERBRAIN_AI_TRANSPORT==='gateway';
}
export function assignedWorkerBrief(brief:FounderBrief):FounderBrief {
 const priorities=brief.priorities.filter(p=>p.section==='marketing'||p.section==='payments');
 return {...brief,priorities,headline:priorities[0]?.title??'No internal work in the assigned scope',recommendation:priorities[0]?.recommendation??'Await new evidence in marketing or payment monitoring.'};
}
export async function productionWorkerTick(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error('Worker configuration unavailable');
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const operation=async(op:string,args:Record<string,unknown>)=>{const {data,error}=await db.rpc('gb_brain_job',{op,args}).abortSignal(AbortSignal.timeout(5000));if(error||!data)throw new Error('Worker checkpoint unavailable');return data;};
 let contract:AiCostContract|undefined;
 // Recovery performs no generation and cannot expose a draft before verified settlement.
 const candidates=await db.from('gb_brain_jobs').select('id').eq('status','uncertain').order('created_at').limit(10);
 if(candidates.error)throw new Error('Draft recovery inventory unavailable');
 for(const row of candidates.data??[])await operation('recover',{id:row.id});
 return workerTick({operation,reason:(brief,actor,stageDraft,onRejected)=>reasonFounder(brief,actor,contract,stageDraft,onRejected),ready:async()=>{
  if(process.env.SUPERBRAIN_AI_TRANSPORT==='openai-direct')return workerAiReady();
  if(process.env.SUPERBRAIN_AI_ENABLED!=='true')return false;
  contract=await configuredGatewayContract();return !!contract&&await gatewayFundingReady(contract);
 },context:async()=>{
  const [{data:founders,error},context,applications]=await Promise.all([
   db.from('gb_founders').select('user_id').limit(2),businessContext(db),
   db.from('partner_applications').select('id,status,created_at').eq('status','pending').order('created_at',{ascending:false}).limit(100),
  ]);
  if(error||founders?.length!==1||applications.error)throw new Error('Verified sole founder and business inputs required');
  // Intake metadata only. No names, descriptions, contacts or uploaded private files.
  const brief=assignedWorkerBrief(founderBrief({...context.records,applications:applications.data??[]},context.canonical,Date.now(),'Scheduled internal marketing/payment review; partner onboarding and recovery are owned separately'));
  return {actor:founders[0].user_id,brief,saved:context.records.decisions.find(d=>d.decision_key===reasoningInput(brief).key)};
 }});
}
