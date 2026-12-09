'use client';
import {useEffect,useRef,useState} from 'react';
import {call} from '../../lib/superbrain/browser';
import {latestPublications,type ContentPublication} from '../../lib/superbrain/content-publication';
import styles from './content-review.module.css';
type Version={id:string;post_id:string;fingerprint:string;number:number;payload:{caption:string}};
export default function PublicationEvidence({version,rows,approved,onChange}:{version:Version;rows:ContentPublication[];approved:boolean;onChange:()=>Promise<void>}){
 const [platform,setPlatform]=useState<'facebook'|'instagram'>('instagram'),[externalId,setExternalId]=useState(''),[url,setUrl]=useState(''),[caption,setCaption]=useState(version.payload.caption),[note,setNote]=useState(''),[attested,setAttested]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const current=latestPublications(rows,version.id);
 async function save(){setBusy(true);setError('');setNotice('');const observed=new Date().toISOString();try{
  await call('content/publications','POST',{post_id:version.post_id,version_id:version.id,fingerprint:version.fingerprint,platform,external_id:externalId,url,published_caption:caption,note,observed_at:observed,attested});
  if(!alive.current)return;await onChange();if(alive.current){setNotice('External evidence saved. No post was created or changed.');setAttested(false);}
 }catch(e){if(alive.current)setError(e instanceof Error?e.message:'Evidence could not be saved');}finally{if(alive.current)setBusy(false);}}
 return <section aria-label={`Publication evidence for version ${version.number}`}>
  <h4>External publication records</h4><p className={styles.muted}>Owner-recorded evidence from Meta. Saving a record never publishes, verifies through an API, or changes the approved version.</p>
  {!current.length&&<p>No external publication evidence recorded for this version.</p>}
  {current.map(r=><div className={styles.event} key={r.id}><strong>{r.platform==='facebook'?'Facebook':'Instagram'} · owner observed</strong><p><a href={r.url} target="_blank" rel="noopener noreferrer">Open recorded post</a></p><p className={styles.fingerprint}>Post ID: {r.external_id}</p><p>Observed {new Date(r.observed_at).toLocaleString('en-SG',{timeZone:'Asia/Singapore'})} Singapore time</p><p className={r.published_caption===version.payload.caption?styles.muted:styles.warning}>{r.published_caption===version.payload.caption?'Recorded caption matches this approved version.':'Recorded caption differs from this approved version. The original approval does not cover the changed wording.'}</p><p className={styles.caption}>{r.published_caption||'No caption observed.'}</p><p>{r.note}</p></div>)}
  <details><summary>Record or correct external evidence</summary>
   {!approved?<p>Exact-version approval history is required before linking an external post.</p>:<><p>Check the live post and its images first. Corrections append evidence; earlier records remain in history. Do not use this form to claim an unpublished draft is live.</p>
   <label>Platform<select disabled={busy} value={platform} onChange={e=>{setPlatform(e.target.value as typeof platform);setUrl('');setExternalId('');setAttested(false);}}><option value="instagram">Instagram</option><option value="facebook">Facebook</option></select></label>
   <label>Numeric post ID from Meta<input inputMode="numeric" value={externalId} maxLength={40} disabled={busy} onChange={e=>setExternalId(e.target.value)}/></label>
   <label>Canonical post permalink<input type="url" value={url} maxLength={1000} disabled={busy} placeholder={platform==='instagram'?'https://www.instagram.com/p/…/':'https://www.facebook.com/permalink.php?story_fbid=…&id=…'} onChange={e=>setUrl(e.target.value)}/></label>
   <label>Caption observed on the live post<textarea value={caption} maxLength={1500} disabled={busy} onChange={e=>setCaption(e.target.value)}/></label>
   <label>Evidence or correction note<textarea value={note} maxLength={2000} disabled={busy} placeholder="What you checked, including images and any changes from the approved version" onChange={e=>setNote(e.target.value)}/></label>
   <label className={styles.check}><input type="checkbox" checked={attested} disabled={busy} onChange={e=>setAttested(e.target.checked)}/>I just checked this live post, its images and caption, and this record accurately describes the publication.</label>
   <button disabled={busy||!attested||!note.trim()||!externalId||!url} onClick={()=>void save()}>{busy?'Saving evidence…':'Save external evidence only'}</button></>}
  </details>
  {rows.some(r=>r.version_id===version.id)&&<details><summary>Publication evidence history</summary>{rows.filter(r=>r.version_id===version.id).map(r=><div className={styles.event} key={r.id}><strong>{r.platform}</strong><p>{new Date(r.recorded_at).toLocaleString('en-SG',{timeZone:'Asia/Singapore'})} · {r.external_id}</p><p>{r.published_caption||'No caption observed.'}</p><p>{r.note}</p></div>)}</details>}
  {error&&<p role="alert" className={styles.warning}>{error}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}
