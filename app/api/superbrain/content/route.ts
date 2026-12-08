import {contentIdentity,contentBody,contentError,contentSources,readContentDay,reviewRpc,singaporeDay} from '../../../../lib/superbrain/content-review';
export const runtime='nodejs';
export async function GET(request:Request){try{const {db}=await contentIdentity(request);return Response.json({data:await readContentDay(db,new URL(request.url).searchParams.get('date')??singaporeDay())},{headers:{'Cache-Control':'private, no-store'}});}catch(e){return contentError(e);}}
export async function POST(request:Request){try{const {db}=await contentIdentity(request),b=await contentBody(request);
 if(!['choose','request_changes','reject','approve','revise'].includes(b.operation))return Response.json({error:'Unknown review operation'},{status:400,headers:{'Cache-Control':'no-store'}});
 const {operation,...args}=b;if(operation==='revise')args.sources=contentSources(args.sources);
 return Response.json({data:await reviewRpc(db,operation,args)},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){return contentError(e);}}
