import {expect,it,vi,afterEach} from 'vitest';
import {founderBrief} from '../../lib/superbrain/founder-brain';
import {reasoningInput,validatedReasoning,reasonFounder} from '../../lib/superbrain/founder-reasoning';
afterEach(()=>vi.unstubAllEnvs());
const brief=()=>founderBrief({enquiries:[{id:'e',listing_id:'l',status:'new',message:'PRIVATE_MESSAGE',owner_id:'PRIVATE_OWNER'}],health:[{value:'PRIVATE_HEALTH'}]},[],Date.parse('2026-12-02T00:00:00Z'));
it('uses stable daily evidence identity and excludes raw customer/family records',()=>{
 const a=brief(),input=reasoningInput(a);
 expect(reasoningInput(a).id).toBe(input.id);expect(JSON.stringify(input)).not.toMatch(/PRIVATE_/);
 expect(reasoningInput({...a,generated_at:'2026-12-03T00:00:00Z'}).id).not.toBe(input.id);
});
it('accepts a finished draft only for a current supplied priority and retains source evidence',()=>{
 const b=brief(),p=b.priorities[0];const raw={priority_key:p.key,why:'Existing parent interest needs a response.',draft:'Thank you for your enquiry. We are checking current activity details before confirming the next step.',steps:['Review the linked activity source.']};
 const result=validatedReasoning(JSON.stringify(raw),b)!;
 expect(result.evidence).toEqual(p.evidence);expect(result.prepared_artifacts[0].status).toContain('Unverified');expect(result.key).toMatch(/^ai:/);
 expect(validatedReasoning(JSON.stringify({...raw,priority_key:'invented'}),b)).toBeUndefined();
 expect(validatedReasoning(JSON.stringify({...raw,steps:[]}),b)).toBeUndefined();
 expect(validatedReasoning(JSON.stringify({...raw,draft:'x'.repeat(3001)}),b)).toBeUndefined();
 expect(validatedReasoning('not json',b)).toBeUndefined();
});
it('does not pretend rules are live model output when AI is disabled',async()=>{
 vi.stubEnv('SUPERBRAIN_AI_ENABLED','false');expect(await reasonFounder(brief(),'founder')).toBeUndefined();
});
