import {expect,it,vi,afterEach} from 'vitest';
const {budgeted}=vi.hoisted(()=>({budgeted:vi.fn()}));
vi.mock('../../lib/superbrain/paid-ai',async original=>({...await original<typeof import('../../lib/superbrain/paid-ai')>(),budgetedAiText:budgeted}));
import {withCampaignReplacement,replacementTitle} from '../../lib/superbrain/campaign-replacement';
import {campaignReviewBlockers} from '../../lib/superbrain/campaign-review';
import {founderBrief} from '../../lib/superbrain/founder-brain';
import {preparedReasoning,validatedReasoning,reasonFounder,reasoningInput} from '../../lib/superbrain/founder-reasoning';
afterEach(()=>vi.clearAllMocks());
function fixture(){const brief=founderBrief({}),source=brief.priorities.find(p=>p.kind==='organic-production')!;return {brief,raw:{priority_key:source.key,why:'Prepare a family campaign.',steps:['Review the film.'],campaign:{caption:'This family visited PRIVATE_PROVIDER. Discover gobela.sg.',shots:['Mother closes a notebook.','Father packs a backpack.','Daughter catches a ball.'],release_checks:['Approve exact media before release.']},draft:null}};}
it('prepares a labelled useful replacement without changing the rejected historical output',()=>{
 const original=[{title:'Campaign caption',body:'This family visited PRIVATE_PROVIDER. Discover gobela.sg.',status:'Unverified AI draft'},{title:'Shot-by-shot storyboard',body:'Mother and daughter share a ball.',status:'Unverified AI draft'}];
 const before=JSON.stringify(original),result=withCampaignReplacement(original);
 expect(JSON.stringify(original)).toBe(before);expect(result.slice(0,2)).toEqual(original);
 expect(result.at(-1)?.title).toBe(replacementTitle);expect(result.at(-1)?.body).toContain('Next action:');expect(result.at(-1)?.body).not.toContain('PRIVATE_PROVIDER');expect(withCampaignReplacement(result)).toBe(result);
});
it('keeps the same request identity while distinguishing editorial work from validated model output',()=>{
 const {brief,raw}=fixture();expect(validatedReasoning(JSON.stringify(raw),brief)).toBeUndefined();
 const replacement=preparedReasoning(JSON.stringify(raw),brief)!;
 expect(replacement.id).toBe(reasoningInput(brief).id);expect(replacement.kind).toBe('editorial-replacement');
 expect(replacement.prepared_artifacts.every(a=>a.status.includes('editorial replacement'))).toBe(true);
 expect(campaignReviewBlockers(replacement.prepared_artifacts)).toEqual([]);expect(JSON.stringify(replacement.prepared_artifacts)).not.toContain('PRIVATE_PROVIDER');
});
it('does not turn invalid JSON, unknown priorities, non-campaign work or malformed output into success',()=>{
 const {brief,raw}=fixture();
 for(const input of ['not JSON',JSON.stringify({...raw,priority_key:'unknown'}),JSON.stringify({...raw,steps:[]}),JSON.stringify({...raw,campaign:{...raw.campaign,caption:''}}),JSON.stringify({...raw,campaign:{...raw.campaign,release_checks:null}})])expect(preparedReasoning(input,brief)).toBeUndefined();
 const nonOrganic={...brief,priorities:brief.priorities.map(p=>({...p,kind:'payment-review'}))};expect(preparedReasoning(JSON.stringify(raw),nonOrganic)).toBeUndefined();
});
it('uses one paid-call path and stages a labelled replacement but withholds it while billing is unresolved',async()=>{
 const {brief,raw}=fixture(),stage=vi.fn();
 budgeted.mockImplementation(async(_input,id,_contract,onDraft)=>{await onDraft(id,JSON.stringify(raw),'gateway:gen_fixture');return undefined;});
 expect(await reasonFounder(brief,'founder',undefined,stage)).toBeUndefined();
 expect(budgeted).toHaveBeenCalledTimes(1);expect(stage).toHaveBeenCalledTimes(1);expect(stage.mock.calls[0][0].kind).toBe('editorial-replacement');
 budgeted.mockResolvedValueOnce(JSON.stringify(raw));expect((await reasonFounder(brief,'founder'))?.kind).toBe('editorial-replacement');
});
it('presents historical replacements in the daily brief without mutating stored decisions',()=>{
 const artifacts=[{title:'Campaign caption',body:'Our daughter attended a class. Discover gobela.sg.',status:'Unverified'},{title:'Shot-by-shot storyboard',body:'Mother and daughter share a ball.',status:'Unverified'}];
 const row={id:'saved',decision_key:'ai:historical',state:'prepared',proposal:{prepared_artifacts:artifacts}};
 const brief=founderBrief({decisions:[row]});expect(brief.history[0].artifacts.at(-1)?.title).toBe(replacementTitle);expect(artifacts).toHaveLength(2);
});

it('keeps an existing saved editorial refinement instead of adding another competing version',()=>{
 const artifacts=[{title:'Campaign caption',body:'This family visited a venue. Discover gobela.sg.',status:'Unverified'},{title:'Codex editorial refinement — One less weekend to plan',body:'Founder-edited replacement',status:'Editorial review'}];
 expect(withCampaignReplacement(artifacts)).toBe(artifacts);
});
