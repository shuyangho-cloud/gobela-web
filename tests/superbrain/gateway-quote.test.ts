import {it,expect,vi} from 'vitest';
import {refreshGatewayQuote} from '../../lib/superbrain/gateway-quote';
import {gatewayFundingReady,type AiCostContract} from '../../lib/superbrain/paid-ai';
const now=Date.parse('2026-12-03T02:00:00Z');
const policy:AiCostContract={version:1,model:'openai/gpt-4.1-mini',provider:'openai',evidence:'Reviewed model, routing and maximum reservation',reviewedAt:'2026-12-01T00:00:00Z',expiresAt:'2026-12-01T12:00:00Z',maximumUsdMicros:20000,sgdCentsPerUsdCeiling:200,maximumInputBytes:32000,maximumOutputTokens:600};
function source(change:Record<string,unknown>={},fxDate='2026-12-02',sgd='1.4055'){
 const endpoint={provider_name:'openai',has_zdr:true,has_no_training:true,status:0,max_completion_tokens:32768,pricing:{prompt:'0.0000004',completion:'0.0000016'},...change};
 return vi.fn(async(url:RequestInfo|URL)=>new Response(String(url).includes('ecb.europa.eu')?`<Cube time='${fxDate}'><Cube currency='USD' rate='1.0856'/><Cube currency='SGD' rate='${sgd}'/></Cube>`:JSON.stringify({data:{id:policy.model,endpoints:[endpoint]}}))) as unknown as typeof fetch;
}
it('renews only fresh price/privacy/FX evidence while preserving approved model, provider and all spending bounds',async()=>{
 const fetcher=source(),quote=await refreshGatewayQuote(policy,fetcher,now);expect(quote).toMatchObject({...policy,reviewedAt:new Date(now).toISOString(),expiresAt:new Date(now+3600000).toISOString(),evidence:expect.stringContaining('ECB 2026-12-02 USD/SGD')});
 expect(fetcher).toHaveBeenCalledTimes(2);for(const [,options] of vi.mocked(fetcher).mock.calls)expect(options).toMatchObject({redirect:'error',cache:'no-store'});
});
it('refuses price increases beyond the approved reservation and changes to privacy/provider capability',async()=>{
 for(const change of [{pricing:{prompt:'0.000004',completion:'0.000016'}},{pricing:{prompt:'NaN',completion:'0.0000016'}},{has_zdr:false},{has_no_training:false},{status:1},{provider_name:'another-provider'},{max_completion_tokens:100}])expect(await refreshGatewayQuote(policy,source(change),now)).toBeUndefined();
});
it('refuses stale, future and out-of-buffer currency evidence',async()=>{
 for(const date of ['2026-11-20','2026-12-04'])expect(await refreshGatewayQuote(policy,source({},date),now)).toBeUndefined();
 expect(await refreshGatewayQuote(policy,source({},'2026-12-02','2.5'),now)).toBeUndefined();
});
it('fails closed on unavailable evidence, unknown routes or raised hard limits',async()=>{
 expect(await refreshGatewayQuote(policy,vi.fn(async()=>{throw new Error('offline')}) as unknown as typeof fetch,now)).toBeUndefined();
 for(const change of [{model:'other/model'},{provider:'azure'},{maximumUsdMicros:20001},{sgdCentsPerUsdCeiling:201}])expect(await refreshGatewayQuote({...policy,...change},source(),now)).toBeUndefined();
});

it('blocks insufficient or unavailable funding before generation while preserving the four-cent maximum',async()=>{
 expect(await gatewayFundingReady(policy,async()=>({balance:'0'}))).toBe(false);
 expect(await gatewayFundingReady(policy,async()=>({balance:'0.019'}))).toBe(false);
 expect(await gatewayFundingReady(policy,async()=>({balance:'NaN'}))).toBe(false);
 expect(await gatewayFundingReady(policy,async()=>{throw new Error('offline')})).toBe(false);
 expect(await gatewayFundingReady(policy,async()=>({balance:'0.02'}))).toBe(true);
});
