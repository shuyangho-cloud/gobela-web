// Public, read-only probes. Never invokes an authenticated worker or model.
import {pathToFileURL} from 'node:url';
export const probes=[
 {path:'/superbrain',status:200,contains:'Your GoBela command centre'},
 {path:'/api/superbrain/content/meta-check',status:401,jsonError:'Sign in to continue'},
 {path:'/api/superbrain/content/publications',method:'POST',status:401,jsonError:'Sign in to continue'},
 {path:'/api/superbrain/worker',status:401,jsonError:'Unauthorized'},
];
export async function checkAvailability({transport=fetch,attempts=3,delay=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const results=[];
 for(const probe of probes){
  let outcome;
  for(let attempt=1;attempt<=attempts;attempt++){
   const start=Date.now();
   try{
    const response=await transport('https://gobela.sg'+probe.path,{method:probe.method??'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'GoBela-Availability-Monitor/1.0',...(probe.method==='POST'?{'Content-Type':'application/json'}:{})},...(probe.method==='POST'?{body:'{}'}:{})});
    const body=await response.text();
    if(response.status!==probe.status)throw new Error('Unexpected HTTP status');
    if(probe.contains&&!body.includes(probe.contains))throw new Error('Expected page content missing');
    if(probe.jsonError&&JSON.parse(body).error!==probe.jsonError)throw new Error('Expected access denial missing');
    outcome={path:probe.path,ok:true,status:response.status,attempt,milliseconds:Date.now()-start};break;
   }catch{outcome={path:probe.path,ok:false,attempt,milliseconds:Date.now()-start};if(attempt<attempts)await delay(3000);}
  }
  results.push(outcome);
 }
 return {checked_at:new Date().toISOString(),ok:results.every(r=>r.ok),checks:results,scope:'Public page and anonymous access guards only; not signed-in, database or AI-job acceptance.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const result=await checkAvailability();console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=1;}
