import {expect,it,vi} from 'vitest';import {metaReadiness} from '../../lib/superbrain/meta-readiness';
const env={SUPERBRAIN_META_PAGE_ID:'1105312236002694',SUPERBRAIN_META_INSTAGRAM_ID:'17841427898885953',SUPERBRAIN_META_INSTAGRAM_USERNAME:'gobelaapp',SUPERBRAIN_META_API_VERSION:'v25.0',SUPERBRAIN_META_PAGE_TOKEN:'private-test-credential'};
it('checks only the exact GoBela identity and quota without writes or exposing secrets',async()=>{
 const transport=vi.fn().mockResolvedValueOnce(Response.json({id:env.SUPERBRAIN_META_PAGE_ID,instagram_business_account:{id:env.SUPERBRAIN_META_INSTAGRAM_ID,username:'gobelaapp'}})).mockResolvedValueOnce(Response.json({data:[{quota_usage:3,config:{quota_total:100,quota_duration:86400}}]}));
 const r=await metaReadiness(env,transport);expect(r.status).toBe('identity_confirmed');expect(r.permissions_verified).toBe(false);expect(r.publishing_attempted).toBe(false);expect(JSON.stringify(r)).not.toContain('private-test-credential');
 for(const [url,args] of transport.mock.calls){expect(String(url)).not.toContain('private-test-credential');expect(args.method).toBe('GET');expect(args.redirect).toBe('error');}
});
it('fails closed for absent, expired, mismatched and malformed credentials/metadata',async()=>{
 const none=vi.fn();expect((await metaReadiness({...env,SUPERBRAIN_META_PAGE_TOKEN:undefined},none)).status).toBe('credential_missing');expect(none).not.toHaveBeenCalled();
 const expired=vi.fn().mockResolvedValue(Response.json({error:{code:190,message:'private-test-credential'}},{status:400}));expect((await metaReadiness(env,expired)).status).toBe('credential_expired');
 const mismatch=vi.fn().mockResolvedValue(Response.json({id:'another-page'}));expect((await metaReadiness(env,mismatch)).status).toBe('identity_mismatch');expect(mismatch).toHaveBeenCalledTimes(1);
 const unavailable=vi.fn().mockRejectedValue(new Error('private-test-credential'));expect((await metaReadiness(env,unavailable)).status).toBe('check_unavailable');
});
