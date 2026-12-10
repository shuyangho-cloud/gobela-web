'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
let singleton: SupabaseClient | undefined;
export function browserClient() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL; const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Connect the GoBela database to continue.');
  singleton ??= createClient(url,key,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}});
  return singleton;
}
export async function call(path:string,method='GET',body?:unknown,signal?:AbortSignal):Promise<any> {
  const { data }=await browserClient().auth.getSession();
  if (!data.session) throw new Error('Please sign in.');
  let response:Response|undefined;
  for(let attempt=0;attempt<(method==='GET'?2:1);attempt++){
    const active=await browserClient().auth.getSession();
    if(!active.data.session||active.data.session.user.id!==data.session.user.id)throw new Error('Account changed. Please refresh.');
    try{
      response=await fetch(`/api/superbrain/${path}`,{method,cache:'no-store',signal:method==='GET'?AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(15000)]):signal,headers:{Authorization:`Bearer ${active.data.session.access_token}`,...(body ? {'Content-Type':'application/json'} : {})},body:body ? JSON.stringify(body) : undefined});
      if(method!=='GET'||response.status<500||attempt===1)break;
      await response.body?.cancel();
    }catch(error){if(method!=='GET'||attempt===1||signal?.aborted)throw error;}
    if(signal?.aborted)throw new Error('Request cancelled');
  }
  if(!response)throw new Error('Connection unavailable');
  const result=await response.json();
  const current=await browserClient().auth.getSession();
  if(!current.data.session || current.data.session.user.id!==data.session.user.id)throw new Error('Account changed. Please refresh.');
  if (!response.ok) throw new Error(result.error || 'Request failed');
  return result.data;
}
