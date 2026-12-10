import {expect,it,vi} from 'vitest';
import {summarizeHealth,recoverSavedDrafts,founderRecovery} from '../../lib/superbrain/system-health';
const now=Date.parse('2026-12-10T02:00:00Z');
it('distinguishes a current success, stale worker, pause and uncertain billing',()=>{
 const success={id:'one',status:'succeeded',phase:'finished',attempts:1,blocker:'',updated_at:'2026-12-09T16:00:49Z'};
 expect(summarizeHealth([success],false,true,now).state).toBe('operating');expect(summarizeHealth([],false,true,now).state).toBe('attention');
 expect(summarizeHealth([success],true,true,now).state).toBe('paused');expect(summarizeHealth([success],false,false,now).state).toBe('disabled');
 expect(summarizeHealth([success,{...success,id:'two',status:'uncertain',blocker:'Unknown charge'}],false,true,now).issues[0].message).toBe('Unknown charge');
 expect(summarizeHealth([{...success,updated_at:'invalid'}],false,true,now).worker_stale).toBe(true);
});
function fixture(paused=false){const rpc=vi.fn(()=>({abortSignal:async()=>({data:{recovered:true},error:null})}));const query:any={select:()=>query,eq:()=>query,order:()=>query,limit:()=>query,abortSignal:async()=>({data:[{id:'one'}],error:null})};return {rpc,query,db:{from:vi.fn((table:string)=>table==='gb_control'?{select:()=>({abortSignal:()=>({single:async()=>({data:{paused},error:null})})})}:query),rpc}};}
it('safe recovery calls only the existing guarded recover operation and respects pause',async()=>{
 const f=fixture();const result=await recoverSavedDrafts(f.db as any,'founder');expect(result).toMatchObject({checked:1,recovered:1,generation_attempted:false});expect(f.rpc).toHaveBeenCalledExactlyOnceWith('gb_brain_job',{op:'recover',args:{id:'one'}});
 const p=fixture(true);expect((await recoverSavedDrafts(p.db as any)).paused).toBe(true);expect(p.rpc).not.toHaveBeenCalled();
});
it('does not invent success for an unavailable checkpoint or unverified receipt',async()=>{
 const f=fixture();f.rpc.mockReturnValueOnce({abortSignal:async()=>({data:{recovered:false},error:null})});expect((await recoverSavedDrafts(f.db as any)).unresolved).toBe(1);
 const failed=fixture();failed.rpc.mockImplementationOnce(()=>{throw new Error('network');});await expect(recoverSavedDrafts(failed.db as any)).rejects.toThrow();expect(failed.rpc).toHaveBeenCalledOnce();
});

it('persists requested and completed recovery receipts without a model or publication action',async()=>{
 const f=fixture();const audit=vi.fn(()=>({abortSignal:async()=>({error:null})}));const original=f.db.from.getMockImplementation()!;f.db.from.mockImplementation((name:string)=>name==='gb_audit'?{insert:audit}:original(name));
 await founderRecovery('founder',f.db as any);expect(audit.mock.calls.map(c=>(c as any)[0].event)).toEqual(['system_recovery_requested','system_recovery_completed']);expect(f.rpc).toHaveBeenCalledOnce();
});
it('refuses to begin recovery if its durable attempt receipt cannot be saved',async()=>{
 const f=fixture();f.db.from.mockImplementation(()=>({insert:()=>({abortSignal:async()=>({error:{code:'unavailable'}})})}) as any);
 await expect(founderRecovery('founder',f.db as any)).rejects.toThrow('receipt unavailable');expect(f.rpc).not.toHaveBeenCalled();
});
