/** Read-only checks inside the server holding the Secret. Never returns credentials. */
export async function metaReadiness(env:Record<string,string|undefined>=process.env,transport:typeof fetch=fetch){
 const page=env.SUPERBRAIN_META_PAGE_ID,instagram=env.SUPERBRAIN_META_INSTAGRAM_ID,username=env.SUPERBRAIN_META_INSTAGRAM_USERNAME,version=env.SUPERBRAIN_META_API_VERSION,token=env.SUPERBRAIN_META_PAGE_TOKEN;
 const base={checked_at:new Date().toISOString(),meta_enabled:env.SUPERBRAIN_META_ENABLED==='true',execution_enabled:env.SUPERBRAIN_EXECUTION_ENABLED==='true',instagram_enabled:env.SUPERBRAIN_INSTAGRAM_ADAPTER_ENABLED==='true',permissions_verified:false as const,publishing_attempted:false as const};
 if(page!=='1105312236002694'||instagram!=='17841427898885953'||username!=='gobelaapp'||!/^v\d+\.\d+$/.test(version??''))return {...base,status:'configuration_unverified',message:'Expected GoBela Page and Instagram configuration required.'};
 if(!token)return {...base,status:'credential_missing',message:'Production Page credential is not configured.'};
 const get=async(path:string)=>{const response=await transport(`https://graph.facebook.com/${version}/${path}`,{method:'GET',headers:{Authorization:`Bearer ${token}`},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});return {ok:response.ok,data:await response.json()};};
 try{
  const identity=await get('me?fields=id,name,instagram_business_account{id,username}');
  if(!identity.ok)return {...base,status:identity.data?.error?.code===190?'credential_expired':'identity_unverified',message:'Meta identity check failed. Reconnect before publishing.'};
  const linked=identity.data?.instagram_business_account;
  if(identity.data?.id!==page||linked?.id!==instagram||linked?.username!==username)return {...base,status:'identity_mismatch',message:'Credential or linked Instagram differs from GoBela. Publishing must stay blocked.'};
  const quota=await get(`${instagram}/content_publishing_limit?fields=config,quota_usage`),row=quota.data?.data?.[0];
  if(!quota.ok||!Number.isSafeInteger(row?.quota_usage)||row.quota_usage<0||!Number.isSafeInteger(row?.config?.quota_total)||row.config.quota_total<0||!Number.isSafeInteger(row?.config?.quota_duration)||row.config.quota_duration<=0)return {...base,status:'quota_unverified',page_id:page,instagram_id:instagram,username,message:'GoBela identity confirmed; publishing quota could not be verified.'};
  return {...base,status:'identity_confirmed',page_id:page,instagram_id:instagram,username,quota:{used:row.quota_usage,total:row.config.quota_total,duration_seconds:row.config.quota_duration},message:'GoBela identity and quota confirmed. This read-only check does not prove all publishing permissions, available ad budget, or enable execution.'};
 }catch{return {...base,status:'check_unavailable',message:'Meta check unavailable. No publishing or automatic retry occurred.'};}
}
