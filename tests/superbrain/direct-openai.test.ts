import {expect,it,vi} from 'vitest';
import {runDirectOpenAi,directQuoteCovered} from '../../lib/superbrain/direct-openai';
import type {AiCostContract} from '../../lib/superbrain/paid-ai';
const c=():AiCostContract=>({version:1,model:'openai/gpt-4.1-mini',provider:'openai',evidence:'Fixture only',reviewedAt:new Date(Date.now()-1000).toISOString(),expiresAt:new Date(Date.now()+3600000).toISOString(),maximumUsdMicros:10000,sgdCentsPerUsdCeiling:200,maximumInputBytes:1000,maximumOutputTokens:600});
const input={system:'Guide',prompt:'Evidence',maxOutputTokens:300};
function deps(){return {reserve:vi.fn(async()=>true),record:vi.fn(async()=>{}),fetch:vi.fn(async()=>Response.json({id:'chatcmpl-real',model:'gpt-4.1-mini-2025-04-14',created:Math.floor(Date.now()/1000),service_tier:'default',usage:{prompt_tokens:20,completion_tokens:30,total_tokens:50},choices:[{finish_reason:'stop',message:{content:'Prepared draft'}}]}))};}
it('reserves before exactly one direct request and persists the real receipt without pretending invoice settlement',async()=>{
 const d=deps();expect(await runDirectOpenAi(input,c(),'secret',d)).toBe('Prepared draft');
 expect(d.reserve.mock.invocationCallOrder[0]).toBeLessThan(d.fetch.mock.invocationCallOrder[0]);expect(d.fetch).toHaveBeenCalledTimes(1);
 const [url,init]=d.fetch.mock.calls[0] as unknown as [string,RequestInit];expect(url).toBe('https://api.openai.com/v1/chat/completions');expect(JSON.parse(init.body as string)).toMatchObject({store:false,n:1,service_tier:'default',max_completion_tokens:300});
 expect(d.record).toHaveBeenCalledWith(expect.any(String),expect.objectContaining({receipt:'chatcmpl-real',billing:expect.stringContaining('retained')}));
});
it('does not call a provider after a denied reservation or invalid input',async()=>{
 const d=deps();d.reserve.mockResolvedValue(false);expect(await runDirectOpenAi(input,c(),'secret',d)).toBeUndefined();expect(d.fetch).not.toHaveBeenCalled();
 expect(await runDirectOpenAi({...input,prompt:'x'.repeat(1001)},c(),'secret',d)).toBeUndefined();expect(d.reserve).toHaveBeenCalledTimes(1);
});
it('holds unknown costs without retrying and withholds output if receipt persistence fails',async()=>{
 const d=deps();d.fetch.mockRejectedValue(new Error('timeout'));expect(await runDirectOpenAi(input,c(),'secret',d)).toBeUndefined();expect(d.fetch).toHaveBeenCalledTimes(1);
 const e=deps();e.record.mockRejectedValue(new Error('audit unavailable'));expect(await runDirectOpenAi(input,c(),'secret',e)).toBeUndefined();expect(e.fetch).toHaveBeenCalledTimes(1);
});
it('records but withholds incomplete outputs',async()=>{
 const d=deps();d.fetch.mockResolvedValue(Response.json({id:'chatcmpl-incomplete',model:'gpt-4.1-mini',created:Math.floor(Date.now()/1000),choices:[{finish_reason:'length',message:{content:'partial'}}]}));
 expect(await runDirectOpenAi(input,c(),'secret',d)).toBeUndefined();expect(d.record).toHaveBeenCalledTimes(1);
});
it('rejects stale pricing, free-credit assumptions and underfunded maximum quotes',()=>{
 const contract=c();const pricing={model:contract.model,reviewedAt:contract.reviewedAt,expiresAt:contract.expiresAt,evidence:'Fixture price evidence',inputUsdMicrosPerMillion:400000,outputUsdMicrosPerMillion:1600000};
 expect(directQuoteCovered(JSON.stringify(pricing),contract,input)).toBe(true);
 expect(directQuoteCovered(JSON.stringify(pricing),{...contract,maximumUsdMicros:1},input)).toBe(false);
 expect(directQuoteCovered(JSON.stringify({...pricing,inputUsdMicrosPerMillion:0}),contract,input)).toBe(false);
 expect(directQuoteCovered(JSON.stringify({...pricing,expiresAt:new Date(Date.now()-1).toISOString()}),contract,input)).toBe(false);
});
it('enforces the same structured response contract while retaining direct privacy and size guards',async()=>{
 const d=deps(),schema={type:'object' as const,properties:{caption:{type:'string' as const}},required:['caption'],additionalProperties:false};
 await runDirectOpenAi({...input,outputSchema:schema},c(),'fixture-only',d);
 const [,init]=d.fetch.mock.calls[0] as unknown as [string,RequestInit];expect(JSON.parse(init.body as string)).toMatchObject({store:false,response_format:{type:'json_schema',json_schema:{strict:true,schema}}});
 const oversized=deps();await runDirectOpenAi({...input,outputSchema:{...schema,description:'x'.repeat(1100)}},c(),'fixture-only',oversized);expect(oversized.reserve).not.toHaveBeenCalled();
});
