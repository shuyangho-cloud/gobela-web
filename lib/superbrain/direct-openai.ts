import {randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {parseAiCostContract,type AiCostContract,type AiTextInput} from './paid-ai';
type Input=AiTextInput;
type Dependencies={reserve:(id:string,c:AiCostContract)=>Promise<boolean>;record:(id:string,receipt:Record<string,unknown>)=>Promise<void>;fetch:typeof fetch};
/** Reuse the existing provider account, never its public chat route or fallback chain.
 * Direct API usage is not an invoice. Keep the entire maximum reservation held
 * until independently reconciled; never invent a Gateway receipt or free call. */
export async function runDirectOpenAi(input:Input,contract:AiCostContract,key:string,deps:Dependencies,id:string=randomUUID()){
 if(!parseAiCostContract(JSON.stringify(contract),contract.model)||contract.provider!=='openai'||!/^openai\/(gpt-4o-mini|gpt-4\.1-mini)$/.test(contract.model)||!key||
  Buffer.byteLength(input.system)+Buffer.byteLength(input.prompt)+Buffer.byteLength(input.outputSchema?JSON.stringify(input.outputSchema):'')>contract.maximumInputBytes||!Number.isInteger(input.maxOutputTokens)||input.maxOutputTokens<1||input.maxOutputTokens>contract.maximumOutputTokens)return;
 try{
  if(!await deps.reserve(id,contract)||!parseAiCostContract(JSON.stringify(contract),contract.model))return;
  const response=await deps.fetch('https://api.openai.com/v1/chat/completions',{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({model:contract.model.slice(7),messages:[{role:'system',content:input.system},{role:'user',content:input.prompt}],max_completion_tokens:input.maxOutputTokens,service_tier:'default',store:false,n:1,...(input.outputSchema?{response_format:{type:'json_schema',json_schema:{name:'gobela_internal_work',strict:true,schema:input.outputSchema}}}:{})})});
  if(!response.ok)return;
  const result=await response.json();
  if(typeof result.id!=='string'||!/^chatcmpl-[A-Za-z0-9_-]{1,180}$/.test(result.id))return;
  const usage=result.usage;
  // Persist receipt even if content/usage is incomplete. Never store prompts, key or output here.
  await deps.record(id,{provider:'openai',receipt:result.id,model:typeof result.model==='string'?result.model.slice(0,100):null,created:Number.isSafeInteger(result.created)?result.created:null,
   prompt_tokens:Number.isSafeInteger(usage?.prompt_tokens)?usage.prompt_tokens:null,completion_tokens:Number.isSafeInteger(usage?.completion_tokens)?usage.completion_tokens:null,billing:'Maximum reservation retained; API usage is not a reconciled invoice'});
  if(typeof result.model!=='string'||!(result.model===contract.model.slice(7)||result.model.startsWith(contract.model.slice(7)+'-'))||result.service_tier!=='default'||!Number.isSafeInteger(result.created)||result.created*1000>Date.now()+60000||result.created*1000<Date.now()-300000||
   !Number.isSafeInteger(usage?.prompt_tokens)||usage.prompt_tokens<1||!Number.isSafeInteger(usage?.completion_tokens)||usage.completion_tokens<1||usage.completion_tokens>input.maxOutputTokens||!Number.isSafeInteger(usage?.total_tokens)||usage.total_tokens!==usage.prompt_tokens+usage.completion_tokens||result.choices?.length!==1||result.choices[0].finish_reason!=='stop')return;
  const value=result.choices[0].message?.content;
  return typeof value==='string'&&value.length<=12000?value.trim()||undefined:undefined;
 }catch{return;}// No retries/fallback; ambiguous outcomes remain reserved.
}
export async function directOpenAiText(input:Input,actorId:string,id:string){
 if(process.env.SUPERBRAIN_AI_ENABLED!=='true'||process.env.SUPERBRAIN_AI_TRANSPORT!=='openai-direct')return;
 const contract=parseAiCostContract(process.env.SUPERBRAIN_AI_COST_CONTRACT,process.env.SUPERBRAIN_AI_MODEL);
 // store:false is not ZDR. Preserve the existing privacy bar; require account evidence.
 const privacy=Date.parse(process.env.SUPERBRAIN_OPENAI_ZDR_VERIFIED_UNTIL??'');
 const evidence=process.env.SUPERBRAIN_OPENAI_PRIVACY_EVIDENCE;
 if(!contract||!directQuoteCovered(process.env.SUPERBRAIN_OPENAI_DIRECT_PRICING,contract,input)||!Number.isFinite(privacy)||privacy<=Date.now()||!evidence||evidence.length>500||!process.env.OPENAI_API_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)return;
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 return runDirectOpenAi(input,contract,process.env.OPENAI_API_KEY,{
  reserve:async(request_id,c)=>{const {data,error}=await db.rpc('gb_budget_reserve_ai',{request_id,contract:c}).abortSignal(AbortSignal.timeout(5000));if(error)throw error;return data?.acquired===true;},
  record:async(entity_id,details)=>{const {error}=await db.from('gb_audit').insert({actor_id:actorId,entity_id,event:'direct_ai_usage_pending_invoice',details}).abortSignal(AbortSignal.timeout(5000));if(error)throw error;},fetch,
 },id);
}

/** Use a byte upper bound for text input tokens plus a generous fixed chat envelope.
 * Do not assume cached-input discounts, free credit or a model alias price. */
export function directQuoteCovered(raw:string|undefined,c:AiCostContract,input:Input,now=Date.now()){
 try{const p=JSON.parse(raw??'');const reviewed=Date.parse(p.reviewedAt),expiry=Date.parse(p.expiresAt);
  if(p.model!==c.model||!Number.isFinite(reviewed)||reviewed>now||!Number.isFinite(expiry)||expiry<=now||expiry-reviewed>86400000||typeof p.evidence!=='string'||!p.evidence.trim()||p.evidence.length>500||
   ![p.inputUsdMicrosPerMillion,p.outputUsdMicrosPerMillion].every(v=>Number.isSafeInteger(v)&&v>0&&v<=1000000000))return false;
  const tokens=Buffer.byteLength(input.system)+Buffer.byteLength(input.prompt)+Buffer.byteLength(input.outputSchema?JSON.stringify(input.outputSchema):'')+512;
  const numerator=tokens*p.inputUsdMicrosPerMillion+input.maxOutputTokens*p.outputUsdMicrosPerMillion;
  return Number.isSafeInteger(numerator)&&Math.ceil(numerator/1000000)<=c.maximumUsdMicros;
 }catch{return false;}
}
