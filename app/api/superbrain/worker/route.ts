import {createGateway} from 'ai';
import {reconcileStoredAiBilling} from '../../../../lib/superbrain/paid-ai';
import {timingSafeEqual} from 'node:crypto';
import {productionWorkerTick} from '../../../../lib/superbrain/brain-worker';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET,auth=request.headers.get('authorization')??'';
 const expected=secret?`Bearer ${secret}`:'';
 if(!secret||secret.length<32||Buffer.byteLength(auth)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(auth),Buffer.from(expected)))return Response.json({error:'Unauthorized'},{status:401,headers:{'Cache-Control':'no-store'}});
 if(process.env.VERCEL_ENV!=='production'||process.env.SUPERBRAIN_WORKER_ENABLED!=='true')return Response.json({state:'disabled'},{headers:{'Cache-Control':'no-store'}});
 if(new URL(request.url).searchParams.get('diagnostic')==='billing'){
  try{return Response.json({...await reconcileStoredAiBilling(),generation_attempted:false},{headers:{'Cache-Control':'no-store'}});}
  catch{return Response.json({error:'Billing reconciliation unavailable; holds retained',generation_attempted:false},{status:503,headers:{'Cache-Control':'no-store'}});}
 }
 if(new URL(request.url).searchParams.get('diagnostic')==='gateway'){
  try{
   const gateway=createGateway({fetch:(url,init)=>fetch(url,{...init,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)})});
   const credits=await gateway.getCredits();
   return Response.json({gateway:'authenticated',funded_for_bounded_request:Number.isFinite(Number(credits.balance))&&Number(credits.balance)>=0.02,generation_attempted:false},{headers:{'Cache-Control':'no-store'}});
  }catch(error){
   const e=error as {name?:unknown;statusCode?:unknown};
   return Response.json({gateway:'unavailable',error_type:typeof e.name==='string'?e.name.slice(0,80):'Unknown',status:typeof e.statusCode==='number'?e.statusCode:null,generation_attempted:false},{status:503,headers:{'Cache-Control':'no-store'}});
  }
 }
 try{
  const billing=await reconcileStoredAiBilling().catch(()=>({unavailable:true,holds_retained:true}));
  return Response.json({...await productionWorkerTick(),billing},{headers:{'Cache-Control':'no-store'}});
 }
 catch{return Response.json({error:'Worker unavailable; existing leases and cost holds preserved'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
