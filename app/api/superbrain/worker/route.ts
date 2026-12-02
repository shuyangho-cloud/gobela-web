import {timingSafeEqual} from 'node:crypto';
import {productionWorkerTick} from '../../../../lib/superbrain/brain-worker';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET,auth=request.headers.get('authorization')??'';
 const expected=secret?`Bearer ${secret}`:'';
 if(!secret||secret.length<32||Buffer.byteLength(auth)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(auth),Buffer.from(expected)))return Response.json({error:'Unauthorized'},{status:401,headers:{'Cache-Control':'no-store'}});
 if(process.env.VERCEL_ENV!=='production'||process.env.SUPERBRAIN_WORKER_ENABLED!=='true')return Response.json({state:'disabled'},{headers:{'Cache-Control':'no-store'}});
 try{return Response.json(await productionWorkerTick(),{headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({error:'Worker unavailable; existing leases and cost holds preserved'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
