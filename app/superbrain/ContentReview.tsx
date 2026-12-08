'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {call} from '../../lib/superbrain/browser';
import {reviewImageBlob,uploadReviewImage} from '../../lib/superbrain/content-browser';
import type {ContentDay,ContentPost,ContentMedia,ContentSource} from '../../lib/superbrain/content-review';
import styles from './content-review.module.css';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Singapore',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function PrivateImage({asset,owner,onViewed}:{asset:ContentMedia;owner:string;onViewed?:()=>void}){
 const [url,setUrl]=useState(''),[error,setError]=useState('');
 useEffect(()=>{const controller=new AbortController();let objectUrl='';setUrl('');setError('');
  reviewImageBlob(asset.id,owner,controller.signal).then(blob=>{if(controller.signal.aborted)return;objectUrl=URL.createObjectURL(blob);setUrl(objectUrl);}).catch(()=>{if(!controller.signal.aborted)setError('Image could not load. Refresh before approving.');});
  return()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[asset.id,owner]);
 return <div className={styles.image}>{url?<img src={url} alt="Exact private post artwork" width={asset.width} height={asset.height} onLoad={onViewed}/>:<p role={error?'alert':undefined}>{error||'Loading private image…'}</p>}</div>;
}
function Suggestion({post,data,owner,onChange}:{post:ContentPost;data:ContentDay;owner:string;onChange:()=>Promise<void>}){
 const versions=data.versions.filter(v=>v.post_id===post.id),latest=versions.find(v=>v.id===post.latest_version_id);
 const [viewId,setViewId]=useState(post.latest_version_id),[slide,setSlide]=useState(0),[seen,setSeen]=useState<string[]>([]),[ack,setAck]=useState(false);
 const [feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[editing,setEditing]=useState(false);
 const [caption,setCaption]=useState(latest?.payload.caption??''),[title,setTitle]=useState(latest?.payload.title??''),[sources,setSources]=useState<ContentSource[]>(latest?.payload.sources??[]),[media,setMedia]=useState<ContentMedia[]>(latest?.payload.media??[]);
 const alive=useRef(true),controller=useRef<AbortController|null>(null);useEffect(()=>{alive.current=true;return()=>{alive.current=false;controller.current?.abort();};},[]);
 const v=versions.find(v=>v.id===viewId)??latest,selected=data.day?.selected_post_id===post.id,isLatest=v?.id===post.latest_version_id;
 async function act(operation:string){if(!v)return;setBusy(true);setError('');setNotice('');try{await call('content','POST',{operation,post_id:post.id,expected_version:v.id,fingerprint:v.fingerprint,feedback});if(!alive.current)return;await onChange();if(alive.current){setNotice(operation==='approve'?'This exact version is approved. Nothing was published.':'Review saved.');setFeedback('');}}catch(e){if(alive.current)setError(e instanceof Error?e.message:'Review failed');}finally{if(alive.current)setBusy(false);}}
 async function upload(files:FileList|null){if(!files?.length)return;if(files.length+media.length>6){setError('Use at most six slides. Remove a slide before replacing it.');return;}setBusy(true);setError('');controller.current=new AbortController();try{const uploaded:ContentMedia[]=[];for(const file of Array.from(files))uploaded.push(await uploadReviewImage(file,owner,controller.current.signal));if(alive.current)setMedia(old=>[...old,...uploaded]);}catch(e){if(alive.current)setError(e instanceof Error?e.message:'Upload failed');}finally{if(alive.current)setBusy(false);}}
 async function revise(){if(!latest)return;setBusy(true);setError('');try{await call('content','POST',{operation:'revise',post_id:post.id,expected_version:latest.id,title,caption,sources,media:media.map(m=>m.id),feedback});if(alive.current)await onChange();}catch(e){if(alive.current)setError(e instanceof Error?e.message:'Revision failed');}finally{if(alive.current)setBusy(false);}}
 if(!v)return <article className={styles.card}><h3>Suggestion {post.slot}</h3><p>Artwork has not finished uploading. Prepare or refresh the day before review.</p></article>;
 const image=v.payload.media[slide],allSeen=v.payload.media.every(m=>seen.includes(m.id));
 return <article className={styles.card} aria-label={`Suggestion ${post.slot}`}>
  <div className={styles.badges}><span>Suggestion {post.slot}</span><span>{isLatest?post.state.replaceAll('_',' '):'Earlier version'} · v{v.number}</span>{selected&&<strong>Chosen</strong>}</div>
  <h3>{v.payload.title}</h3>
  <label>Version<select value={v.id} onChange={e=>{setViewId(e.target.value);setSlide(0);setSeen([]);setAck(false);}}>{versions.map(version=><option key={version.id} value={version.id}>Version {version.number}{version.id===post.latest_version_id?' · current':''}</option>)}</select></label>
  {image&&<PrivateImage key={image.id} asset={image} owner={owner} onViewed={()=>setSeen(old=>old.includes(image.id)?old:[...old,image.id])}/>}
  <div className={styles.slides}><button disabled={slide===0} onClick={()=>setSlide(i=>i-1)} aria-label={`Previous slide for suggestion ${post.slot}`}>←</button><span>Slide {slide+1} of {v.payload.media.length}</span><button disabled={slide>=v.payload.media.length-1} onClick={()=>setSlide(i=>i+1)} aria-label={`Next slide for suggestion ${post.slot}`}>→</button></div>
  <p className={styles.caption}>{v.payload.caption}</p>
  <p className={styles.muted}>{v.payload.media.some(m=>m.origin==='graphic-template')?'Application-rendered graphic review draft.':'Uploaded artwork review draft.'} Exact media approval does not publish.</p>
  <details><summary>Sources and version details</summary><ul>{v.payload.sources.map((source,i)=><li key={i}><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a><small>{source.checked_at?`Source check recorded ${new Date(source.checked_at).toLocaleDateString('en-SG')}`:'Editorial/source reference — not independently rechecked'}</small></li>)}</ul><p className={styles.fingerprint}>Version fingerprint: {v.fingerprint}</p><p>{new Date(v.created_at).toLocaleString('en-SG',{timeZone:'Asia/Singapore'})} Singapore time</p></details>
  {!isLatest&&<p className={styles.warning}>Earlier versions remain available for comparison. Review the current version to make a decision.</p>}
  {error&&<p role="alert" className={styles.warning}>{error}</p>}{notice&&<p role="status">{notice}</p>}
  <div className={styles.actions}><button disabled={busy||!isLatest||post.state==='rejected'||selected} onClick={()=>void act('choose')}>{selected?'Chosen suggestion':'Choose this suggestion'}</button><button disabled={busy||!isLatest} onClick={()=>setEditing(x=>!x)}>{editing?'Close revision editor':'Create a revision'}</button></div>
  <label>Feedback or revision summary<textarea disabled={busy} value={feedback} onChange={e=>setFeedback(e.target.value)} maxLength={2000} placeholder="What should change, or why are you rejecting this version?"/></label>
  <div className={styles.actions}><button disabled={busy||!isLatest||!feedback.trim()} onClick={()=>void act('request_changes')}>Request changes</button><button disabled={busy||!isLatest} onClick={()=>void act('reject')}>Reject version</button></div>
  {editing&&isLatest&&<section className={styles.editor} aria-label={`Revise suggestion ${post.slot}`}><h4>New immutable revision</h4><label>Title<input value={title} maxLength={160} onChange={e=>setTitle(e.target.value)}/></label><label>Caption<textarea value={caption} maxLength={1500} onChange={e=>setCaption(e.target.value)}/></label>
   {sources.map((source,index)=><div className={styles.sourceEditor} key={index}><label>Source label<input value={source.label} maxLength={200} onChange={e=>setSources(old=>old.map((s,i)=>i===index?{...s,label:e.target.value,checked_at:null}:s))}/></label><label>Source HTTPS URL<input type="url" value={source.url} onChange={e=>setSources(old=>old.map((s,i)=>i===index?{...s,url:e.target.value,checked_at:null}:s))}/></label><button disabled={sources.length===1} onClick={()=>setSources(old=>old.filter((_,i)=>i!==index))}>Remove source</button></div>)}
   <button disabled={sources.length>=6} onClick={()=>setSources(old=>[...old,{label:'',url:'https://',checked_at:null}])}>Add source</button><p>Source dates remain recorded with their revision. Edited links are not automatically verified.</p>
   <h4>Slide order</h4>{media.map((m,i)=><div className={styles.slideEdit} key={m.id}><span>Slide {i+1} · {m.width}×{m.height}</span><button disabled={busy||i===0} aria-label={`Move slide ${i+1} earlier`} onClick={()=>setMedia(old=>{const a=[...old];[a[i-1],a[i]]=[a[i],a[i-1]];return a;})}>↑</button><button disabled={busy||i===media.length-1} aria-label={`Move slide ${i+1} later`} onClick={()=>setMedia(old=>{const a=[...old];[a[i],a[i+1]]=[a[i+1],a[i]];return a;})}>↓</button><button disabled={busy} onClick={()=>setMedia(old=>old.filter(x=>x.id!==m.id))}>Remove</button></div>)}
   <label>Upload replacement artwork<input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={busy} onChange={e=>{void upload(e.target.files);e.target.value='';}}/></label><p>Up to six slides; 2 MB per upload. Images are decoded, stripped of extra metadata and stored privately as PNG.</p>
   <button disabled={busy||!feedback.trim()||!media.length||!caption.trim()||!title.trim()} onClick={()=>void revise()}>{busy?'Saving…':'Save new revision'}</button><p>Saving a new revision resets approval for the current post. Earlier versions and feedback remain in history.</p>
  </section>}
  <label className={styles.check}><input type="checkbox" checked={ack} disabled={!isLatest||!allSeen||busy} onChange={e=>setAck(e.target.checked)}/>I reviewed every slide, caption, source and approved cast/brand use for version {v.number}.</label>
  {!allSeen&&<p className={styles.muted}>Open every slide before approving this version.</p>}
  <button className={styles.approve} disabled={busy||!isLatest||!allSeen||!ack||!selected||post.state!=='in_review'||!data.day?.ready} onClick={()=>void act('approve')}>Approve exact version {v.number}</button>
  <details><summary>Feedback and revision history</summary><p className={styles.muted}>Showing up to 1,000 recent events for this day. Saved versions and feedback remain in private storage.</p>{data.events.filter(e=>e.post_id===post.id).map(e=><div className={styles.event} key={e.id}><strong>{e.operation.replaceAll('_',' ')}</strong><p>Version {versions.find(x=>x.id===e.version_id)?.number} · {new Date(e.created_at).toLocaleString('en-SG',{timeZone:'Asia/Singapore'})}</p><p>{e.feedback||'No additional feedback'}</p>{e.operation==='approve'&&<p>Applies only to its recorded version and fingerprint. Nothing was published.</p>}</div>)}</details>
 </article>;
}
export default function ContentReview({ownerId}:{ownerId:string}){
 const [date,setDate]=useState(today),[data,setData]=useState<ContentDay|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');const generation=useRef(0),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;};},[]);
 const refresh=useCallback(async()=>{const current=++generation.current;const result=await call(`content?date=${encodeURIComponent(date)}`);if(alive.current&&current===generation.current)setData(result);},[date]);
 useEffect(()=>{setData(null);setError('');void refresh().catch(e=>{if(alive.current)setError(e.message);});return()=>{generation.current++;};},[refresh,ownerId]);
 async function prepare(){setBusy(true);setError('');const current=++generation.current;try{const result=await call('content/prepare','POST',{});if(alive.current&&current===generation.current)setData(result);}catch(e){if(alive.current)setError(e instanceof Error?e.message:'Preparation failed');}finally{if(alive.current)setBusy(false);}}
 return <section className={styles.review} aria-label="Private Content review"><header><p className={styles.eyebrow}>YOUR PRIVATE CREATIVE DESK</p><h2>Content review</h2><p>Three visual suggestions. Choose a direction, refine it, then approve an exact version. Approval never publishes.</p></header>
  <div className={styles.day}><label>Singapore review date<input type="date" value={date} max={today()} disabled={busy} onChange={e=>setDate(e.target.value)}/></label><button disabled={busy} onClick={()=>{setError('');void refresh().catch(e=>setError(e.message));}}>Refresh review</button>{date===today()&&<button disabled={busy||data?.day?.ready} onClick={()=>void prepare()}>{busy?'Rendering and storing images…':data?.day?.ready?'Today’s three are ready':'Prepare today’s three visuals'}</button>}</div>
  <p className={styles.muted}>Initial suggestions use graphic templates and the official logo. No paid generation, new cast or external publication is triggered.</p>
  {error&&<p role="alert" className={styles.warning}>{error}</p>}{busy&&<p role="status">Preparing private images. Keep this tab open; completed uploads survive a refresh.</p>}
  {!data&&!error&&<p role="status">Loading your private review…</p>}{data&&!data.day&&<p>No suggestions saved for this date. Prepare today’s visuals to begin.</p>}
  {data?.day&&!data.day.ready&&<p role="status">Preparation is incomplete. Refresh to see progress, or retry preparation after the current request finishes. Approval stays unavailable.</p>}
  {data&&<div className={styles.grid}>{data.posts.map(post=><Suggestion key={`${ownerId}:${post.id}:${post.latest_version_id}`} post={post} data={data} owner={ownerId} onChange={refresh}/>)}</div>}
 </section>;
}
