import type {AiCostContract} from './paid-ai';
const fxUrl='https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
type Fetcher=typeof fetch;
/** Refresh evidence only. Never raise approved bounds, change routing, or contact generation. */
export async function refreshGatewayQuote(policy:AiCostContract,fetcher:Fetcher=fetch,now=Date.now()):Promise<AiCostContract|undefined>{
 try{
  const permitted=(policy.model==='openai/gpt-4.1-mini'&&policy.provider==='openai')||(policy.model==='google/gemini-2.5-flash-lite'&&policy.provider==='vertex');
  if(!permitted||policy.maximumUsdMicros>20000||policy.sgdCentsPerUsdCeiling>200)return;
  const source=`https://ai-gateway.vercel.sh/v1/models/${policy.model}/endpoints`;
  const read=async(url:string)=>{const r=await fetcher(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)});if(!r.ok)throw new Error('Evidence unavailable');const text=await r.text();if(text.length>128000)throw new Error('Evidence too large');return text;};
  const [modelText,fxText]=await Promise.all([read(source),read(fxUrl)]);
  const model=JSON.parse(modelText).data;
  if(model?.id!==policy.model||!Array.isArray(model.endpoints))return;
  const endpoints=model.endpoints.filter((e:any)=>e.provider_name===policy.provider);
  if(endpoints.length!==1)return;const endpoint=endpoints[0];
  if(endpoint.has_zdr!==true||endpoint.has_no_training!==true||endpoint.status!==0||endpoint.max_completion_tokens<policy.maximumOutputTokens)return;
  const input=Number(endpoint.pricing?.prompt),output=Number(endpoint.pricing?.completion);
  if(!Number.isFinite(input)||input<=0||!Number.isFinite(output)||output<=0)return;
  // Text-only UTF8-byte upper bound plus envelope allowance and 25% pricing buffer.
  const upperMicros=Math.ceil(((policy.maximumInputBytes+512)*input+policy.maximumOutputTokens*output)*1.25*1e6);
  if(upperMicros>policy.maximumUsdMicros)return;
  const dates=[...fxText.matchAll(/time=['"](\d{4}-\d{2}-\d{2})['"]/g)];
  const usd=[...fxText.matchAll(/currency=['"]USD['"]\s+rate=['"]([0-9.]+)['"]/g)];
  const sgd=[...fxText.matchAll(/currency=['"]SGD['"]\s+rate=['"]([0-9.]+)['"]/g)];
  if(dates.length!==1||usd.length!==1||sgd.length!==1)return;
  const date=Date.parse(dates[0][1]+'T00:00:00Z'),dollar=Number(usd[0][1]),sing=Number(sgd[0][1]);
  if(!Number.isFinite(date)||date>now||now-date>4*86400000||!Number.isFinite(dollar)||dollar<=0||!Number.isFinite(sing)||sing<=0)return;
  const rate=sing/dollar;
  // Conservative accounting buffer; not a representation of final card settlement.
  if(Math.ceil((rate*1.25+0.10)*100)>policy.sgdCentsPerUsdCeiling)return;
  return {...policy,reviewedAt:new Date(now).toISOString(),expiresAt:new Date(now+3600000).toISOString(),evidence:`Fresh ${source}; ${policy.provider} pricing/ZDR/no-training verified. ECB ${dates[0][1]} USD/SGD ${rate.toFixed(6)}; approved SGD accounting ceiling includes buffer, not final bank settlement.`};
 }catch{return;}
}
