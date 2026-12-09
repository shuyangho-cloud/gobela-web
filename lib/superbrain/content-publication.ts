import {Problem} from './domain';
export type ContentPublication={id:string;post_id:string;version_id:string;fingerprint:string;platform:'facebook'|'instagram';external_id:string;url:string;published_caption:string;note:string;observed_at:string;recorded_at:string};
export function publicationInput(value:Record<string,unknown>,now=Date.now()){
 const {post_id,version_id,fingerprint,platform,external_id,published_caption,note,attested}=value;
 if(![post_id,version_id].every(x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x))||typeof fingerprint!=='string'||!/^[0-9a-f]{64}$/.test(fingerprint))throw new Problem(400,'Exact reviewed version required');
 if(!['facebook','instagram'].includes(String(platform))||typeof external_id!=='string'||!/^\d{5,40}$/.test(external_id)||typeof published_caption!=='string'||published_caption.length>1500||typeof note!=='string'||!note.trim()||note.length>2000||attested!==true)throw new Problem(400,'Confirm the platform, post ID, caption and observed evidence');
 let url:URL;try{url=new URL(String(value.url));}catch{throw new Problem(400,'Use a canonical platform permalink');}
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash)throw new Problem(400,'Use a canonical platform permalink');
 if(platform==='instagram'){
  if(!['instagram.com','www.instagram.com'].includes(url.hostname)||!/^\/p\/[A-Za-z0-9_-]+\/$/.test(url.pathname)||url.search)throw new Problem(400,'Use the Instagram /p/ permalink without tracking parameters');
 }else{
  const keys=Array.from(url.searchParams.keys());
  if(!['facebook.com','www.facebook.com'].includes(url.hostname)||url.pathname!=='/permalink.php'||keys.length!==2||new Set(keys).size!==2||!keys.includes('story_fbid')||!keys.includes('id')||!/^[A-Za-z0-9_]+$/.test(url.searchParams.get('story_fbid')??'')||!/^\d+$/.test(url.searchParams.get('id')??''))throw new Problem(400,'Use the Facebook permalink with story_fbid and id only');
 }
 const observed=typeof value.observed_at==='string'?Date.parse(value.observed_at):NaN;if(!Number.isFinite(observed)||observed>now)throw new Problem(400,'Use an actual past observation time');
 const canonical=platform==='instagram'?`https://www.instagram.com${url.pathname}`:`https://www.facebook.com/permalink.php?story_fbid=${url.searchParams.get('story_fbid')}&id=${url.searchParams.get('id')}`;
 return {post_id,version_id,fingerprint,platform,external_id,url:canonical,published_caption,note:note.trim(),observed_at:new Date(observed).toISOString(),attested:true};
}
export function latestPublications(rows:ContentPublication[],versionId:string){
 const seen=new Set<string>();return [...rows].filter(r=>r.version_id===versionId).sort((a,b)=>Date.parse(b.recorded_at)-Date.parse(a.recorded_at)||b.id.localeCompare(a.id)).filter(r=>{const key=r.platform+':'+r.external_id;if(seen.has(key))return false;seen.add(key);return true;});
}
