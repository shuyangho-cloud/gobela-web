import {afterEach,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({getUser:vi.fn(),founder:vi.fn()}));
vi.mock('../../lib/superbrain/db',async(importOriginal)=>({...await importOriginal<typeof import('../../lib/superbrain/db')>(),client:()=>({auth:{getUser:mocks.getUser}}),founder:mocks.founder}));
import {contentIdentity} from '../../lib/superbrain/content-review';
const request=()=>new Request('http://localhost/api/superbrain/content',{headers:{Authorization:'Bearer local-test-token'}});
afterEach(()=>{vi.clearAllMocks();vi.unstubAllEnvs();});
it('reports temporary Auth outages without treating them as invalid credentials',async()=>{
 for(const error of [{name:'AuthRetryableFetchError',status:0},{name:'AuthApiError',status:504}]){mocks.getUser.mockResolvedValue({data:{user:null},error});await expect(contentIdentity(request())).rejects.toMatchObject({status:503});}
 expect(mocks.founder).not.toHaveBeenCalled();
});
it('rejects genuine invalid and anonymous sessions before founder access',async()=>{
 for(const result of [{data:{user:null},error:{name:'AuthApiError',status:401}},{data:{user:{id:'anonymous',is_anonymous:true}},error:null}]){mocks.getUser.mockResolvedValue(result);await expect(contentIdentity(request())).rejects.toMatchObject({status:401});}
 expect(mocks.founder).not.toHaveBeenCalled();
});
it('requires verified identity, founder membership and the explicit review flag',async()=>{
 mocks.getUser.mockResolvedValue({data:{user:{id:'local-founder',is_anonymous:false}},error:null});mocks.founder.mockResolvedValue(undefined);vi.stubEnv('SUPERBRAIN_CONTENT_REVIEW_ENABLED','false');await expect(contentIdentity(request())).rejects.toMatchObject({status:503});
 vi.stubEnv('SUPERBRAIN_CONTENT_REVIEW_ENABLED','true');expect((await contentIdentity(request())).user.id).toBe('local-founder');expect(mocks.getUser).toHaveBeenCalledWith('local-test-token');expect(mocks.founder).toHaveBeenCalledWith(expect.anything(),'local-founder');
});
