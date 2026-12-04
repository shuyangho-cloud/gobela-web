import {expect,it,vi,afterEach} from 'vitest';
import {workerTick,assignedWorkerBrief} from '../../lib/superbrain/brain-worker';
import {founderBrief} from '../../lib/superbrain/founder-brain';
import {reasoningInput} from '../../lib/superbrain/founder-reasoning';
import {GET} from '../../app/api/superbrain/worker/route';
const {credits,billing}=vi.hoisted(()=>({credits:vi.fn(async()=>({balance:'0.00'})),billing:vi.fn()}));
vi.mock('../../lib/superbrain/paid-ai',async original=>({...await original<typeof import('../../lib/superbrain/paid-ai')>(),reconcileStoredAiBilling:billing}));
vi.mock('ai',()=>({createGateway:()=>({getCredits:credits})}));
afterEach(()=>{vi.unstubAllEnvs();credits.mockReset();billing.mockReset();});
function deps(){const brief=founderBrief({}),request=reasoningInput(brief);return {context:vi.fn(async()=>({brief,actor:'founder',saved:undefined as unknown})),operation:vi.fn(async(op:string):Promise<any>=>op==='claim'?{id:request.id,job_key:request.key,lease:'lease'}:{}),reason:vi.fn(async()=>({...brief.priorities[0],id:request.id,key:request.key})),ready:()=>true};}
it('checkpoints generation before the model and persists its internal result',async()=>{
 const d=deps();expect((await workerTick(d)).state).toBe('prepared');expect(d.operation.mock.calls.map(c=>c[0])).toEqual(['enqueue','claim','generating','complete']);
 expect(d.operation.mock.invocationCallOrder[2]).toBeLessThan(d.reason.mock.invocationCallOrder[0]);
});
it('does not call a model when paused, blocked or reusing saved work',async()=>{
 const a=deps();a.operation.mockImplementation(async op=>op==='claim'?{paused:true}:{});expect((await workerTick(a)).state).toBe('paused');expect(a.reason).not.toHaveBeenCalled();
 const b=deps();b.ready=()=>false;expect((await workerTick(b)).state).toBe('blocked');expect(b.reason).not.toHaveBeenCalled();
 const c=deps();c.context.mockResolvedValue({...await c.context(),saved:{state:'prepared'}});expect((await workerTick(c)).state).toBe('reused');expect(c.reason).not.toHaveBeenCalled();
});
it('keeps ambiguous generation or save failures uncertain without a provider retry',async()=>{
 for(const failure of ['model','save']){const d=deps();if(failure==='model')d.reason.mockRejectedValue(new Error('timeout'));else d.operation.mockImplementation(async op=>{if(op==='claim')return {id:reasoningInput(founderBrief({})).id,job_key:reasoningInput(founderBrief({})).key,lease:'lease'};if(op==='complete')throw new Error('save failed');return {};});
 expect((await workerTick(d)).state).toBe('uncertain');expect(d.reason).toHaveBeenCalledTimes(1);expect(d.operation.mock.calls.at(-1)?.[0]).toBe('uncertain');}
});
it('rejects missing, wrong and unicode cron credentials without touching database',async()=>{
 vi.stubEnv('CRON_SECRET','s'.repeat(32));for(const auth of ['', 'Bearer wrong','Bearer '+'é'.repeat(32)])expect((await GET(new Request('https://test',{headers:{authorization:auth}}))).status).toBe(401);
 vi.stubEnv('VERCEL_ENV','preview');expect(await (await GET(new Request('https://test',{headers:{authorization:'Bearer '+'s'.repeat(32)}}))).json()).toEqual({state:'disabled'});
});

it('diagnoses Gateway authentication without generation or a budget reservation',async()=>{
 vi.stubEnv('CRON_SECRET','s'.repeat(32));vi.stubEnv('VERCEL_ENV','production');vi.stubEnv('SUPERBRAIN_WORKER_ENABLED','true');
 const url='https://test/api/superbrain/worker?diagnostic=gateway';
 expect((await GET(new Request(url))).status).toBe(401);expect(credits).not.toHaveBeenCalled();
 const req=()=>new Request(url,{headers:{authorization:'Bearer '+'s'.repeat(32)}});
 expect(await (await GET(req())).json()).toEqual({gateway:'authenticated',funded_for_bounded_request:false,generation_attempted:false});
 credits.mockResolvedValueOnce({balance:'1.00'});expect((await (await GET(req())).json()).funded_for_bounded_request).toBe(true);
 credits.mockRejectedValueOnce(Object.assign(new Error('private response must not leak'),{name:'GatewayAuthenticationError',statusCode:401}));
 const response=await GET(req());expect(response.status).toBe(503);expect(await response.json()).toEqual({gateway:'unavailable',error_type:'GatewayAuthenticationError',status:401,generation_attempted:false});
});

it('leaves partner onboarding outside the assigned scheduled work and idles without model calls',async()=>{
 const d=deps(),base=await d.context();
 const partner={...base.brief.priorities[0],section:'partners'};
 const scoped=assignedWorkerBrief({...base.brief,priorities:[partner]});expect(scoped.priorities).toEqual([]);
 d.context.mockResolvedValue({...base,brief:scoped});expect((await workerTick(d)).state).toBe('idle');expect(d.reason).not.toHaveBeenCalled();expect(d.operation).not.toHaveBeenCalled();
});

it('reconciles delayed billing with generation paused and never calls the model diagnostic',async()=>{
 vi.stubEnv('CRON_SECRET','s'.repeat(32));vi.stubEnv('VERCEL_ENV','production');vi.stubEnv('SUPERBRAIN_WORKER_ENABLED','true');vi.stubEnv('SUPERBRAIN_AI_ENABLED','false');
 const url='https://test/api/superbrain/worker?diagnostic=billing';
 expect((await GET(new Request(url))).status).toBe(401);expect(billing).not.toHaveBeenCalled();
 billing.mockResolvedValue({settled:1,unresolved:0});const req=new Request(url,{headers:{authorization:'Bearer '+'s'.repeat(32)}});
 expect(await (await GET(req)).json()).toEqual({settled:1,unresolved:0,generation_attempted:false});expect(credits).not.toHaveBeenCalled();
});

it('persists a fixed content rejection reason without automatically regenerating',async()=>{
 const d=deps();const reason=vi.fn(async(_b:unknown,_a:string,_stage:unknown,onRejected?: (reason:string)=>void)=>{onRejected?.('GoBela discovery link missing');return undefined;});
 expect((await workerTick({...d,reason})).state).toBe('uncertain');expect(reason).toHaveBeenCalledTimes(1);
 const call=d.operation.mock.calls.at(-1) as unknown as [string,{reason:string}];expect(call[0]).toBe('uncertain');expect(call[1].reason).toContain('Draft rejected: GoBela discovery link missing');expect(call[1].reason).toContain('no automatic regeneration');
});
