import {createHash} from 'node:crypto';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
import sharp from 'sharp';
import type {ContentPublication} from './content-publication';
import {client,founder,checked,config} from './db';
import {Problem} from './domain';
export const contentBucket='gb-content-review';
export const singaporeDay=(now=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Singapore',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export type ContentSource={label:string;url:string;checked_at:string|null};
export type ContentMedia={id:string;sha256:string;width:number;height:number;bytes:number;mime:string;origin:string};
export type ContentVersion={id:string;post_id:string;number:number;fingerprint:string;created_at:string;payload:{title:string;caption:string;sources:ContentSource[];media:ContentMedia[]}};
export type ContentPost={id:string;slot:number;latest_version_id:string|null;state:string};
export type ContentEvent={id:string;post_id:string;version_id:string;fingerprint:string;operation:string;feedback:string;created_at:string};
export type ContentDay={day:{id:string;review_date:string;selected_post_id:string|null;ready:boolean}|null;posts:ContentPost[];versions:ContentVersion[];events:ContentEvent[];publications?:ContentPublication[]};
export async function reviewRpc(db:SupabaseClient,op:string,args:Record<string,unknown>){
 const result=await db.rpc('gb_content_review',{op,args}).abortSignal(AbortSignal.timeout(10000));
 if(result.error){const known=['Version changed; refresh before reviewing','Exact version required','Choose a ready revision before approval','Feedback required','Revise rejected suggestion first','Uploaded verified media required','Three visual suggestions required','Daily upload limit reached','Preparation lease changed'];throw new Problem(409,known.find(m=>result.error.message.includes(m))??'Review could not be saved. Refresh before retrying.');}
 return checked(result);
}
export async function readContentDay(db:SupabaseClient,date:string):Promise<ContentDay>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Problem(400,'Choose a valid date');
 const {data:day,error}=await db.from('gb_content_days').select('id,review_date,selected_post_id,ready').eq('review_date',date).maybeSingle();if(error)throw new Problem(503,'Content review migration or configuration unavailable');
 if(!day)return {day:null,posts:[],versions:[],events:[]};
 const posts=checked(await db.from('gb_content_posts').select('id,slot,latest_version_id,state').eq('day_id',day.id).order('slot'));
 const ids=posts.map(p=>p.id);if(!ids.length)return {day,posts:[],versions:[],events:[]};
 const [versions,events,publications]=await Promise.all([db.from('gb_content_versions').select('id,post_id,number,fingerprint,payload,created_at').in('post_id',ids).order('number',{ascending:false}).limit(300),db.from('gb_content_events').select('id,post_id,version_id,fingerprint,operation,feedback,created_at').in('post_id',ids).order('created_at',{ascending:false}).limit(1000),db.from('gb_content_publications').select('id,post_id,version_id,fingerprint,platform,external_id,url,published_caption,note,observed_at,recorded_at').in('post_id',ids).order('recorded_at',{ascending:false}).limit(500)]);
 return {day,posts,versions:checked(versions) as ContentVersion[],events:checked(events) as ContentEvent[],publications:checked(publications) as ContentPublication[]};
}
export function contentSources(value:unknown):ContentSource[]{
 if(!Array.isArray(value)||value.length<1||value.length>6)throw new Problem(400,'Add one to six sources');
 return value.map(s=>{if(!s||typeof s.label!=='string'||!s.label.trim()||s.label.length>200||typeof s.url!=='string'||s.url.length>1000)throw new Problem(400,'Source label and HTTPS URL required');
 let u:URL;try{u=new URL(s.url);}catch{throw new Problem(400,'Source URL invalid');}if(u.protocol!=='https:'||u.username||u.password)throw new Problem(400,'Use an HTTPS source without credentials');
 if(s.checked_at!==null&&(!s.checked_at||!Number.isFinite(Date.parse(s.checked_at))||Date.parse(s.checked_at)>Date.now()))throw new Problem(400,'Use an actual past source-check date, or leave it unchecked');
 return {label:s.label.trim(),url:u.href,checked_at:s.checked_at};});
}
export async function normalizeContentImage(input:Uint8Array){
 if(input.byteLength>2*1024*1024)throw new Problem(413,'Image must be at most 2 MB');
 try{
 const image=sharp(input,{limitInputPixels:12000000,failOn:'error'});const meta=await image.metadata();
 if(!['png','jpeg','webp'].includes(meta.format??'')||(meta.pages??1)!==1||!meta.width||!meta.height||Math.min(meta.width,meta.height)<320||Math.max(meta.width,meta.height)>4096)throw new Error('dimensions');
 const {data,info}=await image.rotate().png().toBuffer({resolveWithObject:true});
 if(data.length>4*1024*1024)throw new Problem(413,'Decoded image is too large');
 return {data,width:info.width,height:info.height,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
 }catch(e){if(e instanceof Problem)throw e;throw new Problem(400,'Use a non-animated PNG, JPEG or WebP, 320–4096 pixels per side');}
}
function verifier(){return createClient(config('NEXT_PUBLIC_SUPABASE_URL'),config('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});}
export async function uploadContentImage(db:SupabaseClient,input:Uint8Array,origin:'owner-upload'|'graphic-template'='owner-upload'){
 const image=await normalizeContentImage(input);
 const asset=await reviewRpc(db,'begin_upload',{sha256:image.sha256,bytes:image.bytes,width:image.width,height:image.height,origin});
 const result=await db.storage.from(contentBucket).upload(asset.path,image.data,{contentType:'image/png',upsert:false,cacheControl:'0'});if(result.error)throw new Problem(503,'Private upload failed; retry with a new upload');
 // Verify actual stored bytes, not just a path or a client-supplied checksum.
 const saved=await db.storage.from(contentBucket).download(asset.path);if(saved.error||!saved.data)throw new Problem(503,'Uploaded bytes could not be read back');
 const bytes=new Uint8Array(await saved.data.arrayBuffer());if(bytes.length!==image.bytes||createHash('sha256').update(bytes).digest('hex')!==image.sha256)throw new Problem(409,'Stored image does not match the upload');
 const verify=await verifier().rpc('gb_content_verify_asset',{asset:asset.id,actual_hash:image.sha256}).abortSignal(AbortSignal.timeout(5000));if(verify.error)throw new Problem(503,'Upload verification failed');
 return {id:asset.id,sha256:image.sha256,width:image.width,height:image.height,bytes:image.bytes,mime:'image/png',origin};
}
export async function contentMediaResponse(db:SupabaseClient,id:string){
 if(!/^[0-9a-f-]{36}$/i.test(id))throw new Problem(400,'Invalid image');
 const asset=checked(await db.from('gb_content_assets').select('path,sha256,bytes,verified_at').eq('id',id).single());if(!asset.verified_at)throw new Problem(409,'Image is not verified');
 const result=await db.storage.from(contentBucket).download(asset.path);if(result.error||!result.data)throw new Problem(503,'Private image unavailable');
 const data=new Uint8Array(await result.data.arrayBuffer());if(data.length!==asset.bytes||createHash('sha256').update(data).digest('hex')!==asset.sha256)throw new Problem(409,'Private image changed');
 return new Response(data,{headers:{'Content-Type':'image/png','Content-Length':String(data.length),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
export async function contentIdentity(request:Request){
 const token=/^Bearer (\S+)$/.exec(request.headers.get('authorization')??'')?.[1];if(!token)throw new Problem(401,'Sign in to continue');
 const db=client(token);const {data,error}=await db.auth.getUser(token);
 if(error){if(error.name==='AuthRetryableFetchError'||!error.status||error.status>=500)throw new Problem(503,'Sign-in verification is temporarily unavailable. Your saved review is unchanged; retry shortly.');throw new Problem(401,'Please sign in again');}
 if(!data.user||data.user.is_anonymous)throw new Problem(401,'Please sign in again');
 await founder(db,data.user.id);if(process.env.SUPERBRAIN_CONTENT_REVIEW_ENABLED!=='true')throw new Problem(503,'Content review is awaiting configuration');return {db,user:data.user};
}
export async function contentBody(request:Request){
 if(Number(request.headers.get('content-length')??0)>24000)throw new Problem(413,'Review request too large');
 const reader=request.body?.getReader();const chunks:Uint8Array[]=[];let size=0;if(reader){while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>24000){await reader.cancel();throw new Problem(413,'Review request too large');}chunks.push(value);}}const text=Buffer.concat(chunks).toString('utf8');try{const b=JSON.parse(text);if(!b||typeof b!=='object'||Array.isArray(b))throw new Error();return b;}catch{throw new Problem(400,'Invalid review request');}
}
export function contentError(error:unknown){return Response.json({error:error instanceof Problem?error.message:'Content review unavailable; refresh before retrying'},{status:error instanceof Problem?error.status:503,headers:{'Cache-Control':'private, no-store'}});}
