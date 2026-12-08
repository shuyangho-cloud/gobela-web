'use client';
import {browserClient} from './browser';
async function session(owner:string){const {data}=await browserClient().auth.getSession();if(!data.session||data.session.user.id!==owner)throw new Error('Account changed. Sign in again.');return data.session;}
export async function uploadReviewImage(file:File,owner:string,signal?:AbortSignal){
 if(file.size>2097152)throw new Error('Each image must be at most 2 MB');const s=await session(owner);
 const r=await fetch('/api/superbrain/content/upload',{method:'POST',cache:'no-store',signal,headers:{Authorization:`Bearer ${s.access_token}`,'Content-Type':'application/octet-stream'},body:file});const body=await r.json();await session(owner);if(!r.ok)throw new Error(body.error||'Image upload failed');return body.data;
}
export async function reviewImageBlob(id:string,owner:string,signal:AbortSignal){const s=await session(owner);const r=await fetch(`/api/superbrain/content/media?id=${encodeURIComponent(id)}`,{cache:'no-store',signal,headers:{Authorization:`Bearer ${s.access_token}`}});if(!r.ok)throw new Error('Private image unavailable');const blob=await r.blob();await session(owner);return blob;}
