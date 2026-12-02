import {it,expect,vi,beforeEach} from 'vitest';
import {Problem} from '../../lib/superbrain/domain';
import {founderBrief} from '../../lib/superbrain/founder-brain';
const mocks=vi.hoisted(()=>({authenticate:vi.fn(),founder:vi.fn(),command:vi.fn(),reason:vi.fn()}));
vi.mock('../../lib/superbrain/db',()=>({authenticate:mocks.authenticate,founder:mocks.founder,command:mocks.command,checked:(r:any)=>{if(r.error)throw r.error;return r.data;}}));
vi.mock('../../lib/superbrain/founder-reasoning',async original=>({...await original<typeof import('../../lib/superbrain/founder-reasoning')>(),reasonFounder:mocks.reason}));
import {reasoningInput} from '../../lib/superbrain/founder-reasoning';
import {handle} from '../../lib/superbrain/api';
const post=(body='{}')=>new Request('https://test/api/superbrain/founder/reason',{method:'POST',body});
function database(decisions:any[]=[]){const rpc=vi.fn(async()=>({data:{state:'prepared'},error:null}));return {rpc,from:(name:string)=>{const result={data:name==='gb_decisions'?decisions:[],error:null};const query:any={select:()=>query,order:()=>query,eq:()=>query,limit:async()=>result,in:async()=>result};return query;}};}
beforeEach(()=>{vi.resetAllMocks();mocks.founder.mockResolvedValue(undefined);});
it('rejects non-founders and caller-supplied prompts before any model request',async()=>{
 mocks.authenticate.mockResolvedValue({db:{},user:{id:'parent',user_metadata:{founder:true}}});mocks.founder.mockRejectedValueOnce(new Problem(403,'Founder required'));
 expect((await handle(post(),['founder','reason'])).status).toBe(403);
 expect((await handle(post('{"prompt":"publish now"}'),['founder','reason'])).status).toBe(400);expect(mocks.reason).not.toHaveBeenCalled();
});
it('saves a verified model proposal as internal prepared work through the existing founder RPC',async()=>{
 const db=database(),proposal=founderBrief({}).priorities[0];mocks.authenticate.mockResolvedValue({db,user:{id:'founder'}});mocks.reason.mockResolvedValue(proposal);
 const response=await handle(post(),['founder','reason']);expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toBe('no-store');
 expect(db.rpc).toHaveBeenCalledWith('gb_record_brain_decision',expect.objectContaining({proposal_json:proposal,operation:'prepare'}));
 expect(mocks.reason).toHaveBeenCalledTimes(1);
});
it('reuses saved daily evidence work and reports unavailable AI without saving fake output',async()=>{
 const key=reasoningInput(founderBrief({})).key;const db=database([{decision_key:key,state:'prepared',proposal:{}}]);mocks.authenticate.mockResolvedValue({db,user:{id:'founder'}});
 const response=await handle(post(),['founder','reason']);expect(response.status).toBe(200);expect((await response.json()).data.reused).toBe(true);expect(mocks.reason).not.toHaveBeenCalled();
 const empty=database();mocks.authenticate.mockResolvedValue({db:empty,user:{id:'founder'}});mocks.reason.mockResolvedValue(undefined);
 expect((await handle(post(),['founder','reason'])).status).toBe(503);expect(empty.rpc).not.toHaveBeenCalled();
});
