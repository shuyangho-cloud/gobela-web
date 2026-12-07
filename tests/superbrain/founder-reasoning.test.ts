import {expect,it,vi,afterEach} from 'vitest';
import {founderBrief} from '../../lib/superbrain/founder-brain';
import {reasoningInput,validatedReasoning,reasonFounder,founderOutputSchema,reasoningRejection} from '../../lib/superbrain/founder-reasoning';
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

it('requires finished caption, visual shots and checks for organic campaign preparation',()=>{
 const b=founderBrief({}),source=b.priorities.find(p=>p.kind==='organic-production')!;
 const base={priority_key:source.key,why:'Prepare a useful organic pilot.',steps:['Review the source claims.']};
 expect(validatedReasoning(JSON.stringify({...base,draft:'Focus on finalizing the packet and verify the media.'}),b)).toBeUndefined();
 const campaign={caption:'Make room for a small family adventure. Discover family activities at gobela.sg; check current details with the provider.',shots:['Mother closes her notebook; daughter waits by the door with her backpack.','Father lifts the backpack; match cut into the approved family sharing an activity.','The family walks into afternoon light; a clean logo and discovery call to action appear.'],release_checks:['Review source claims.','Approve exact media and copy.','Keep publishing off until approved.']};
 const prepared=validatedReasoning(JSON.stringify({...base,campaign}),b)!;expect(prepared.prepared_artifacts.map(a=>a.title)).toEqual(['Campaign caption','Shot-by-shot storyboard','Release checks']);expect(prepared.evidence).toEqual(source.evidence);
 expect(validatedReasoning(JSON.stringify({...base,campaign:{...campaign,shots:[]}}),b)).toBeUndefined();
 expect(validatedReasoning(JSON.stringify({...base,campaign:{...campaign,shots:[...campaign.shots.slice(0,2),'Other children play while parents watch.']}}),b)).toBeUndefined();
 expect(validatedReasoning(JSON.stringify({...base,campaign:{...campaign,caption:'Discover holistic growth and joyful family moments.'}}),b)).toBeUndefined();
});

it('grounds organic preparation in checked public programme facts without leaking unverified trial prices',()=>{
 const b=founderBrief({},[{id:'minisport-explorers-1',name:'Explorers',provider:'MiniSport Singapore',is_active:true,trial_price:999,location:'Singapore'}],Date.parse('2026-12-03T00:00:00Z'));
 const organic=b.priorities.find(p=>p.kind==='organic-production')!;expect(organic.evidence.some(e=>e.fact.includes('ages 4–6'))).toBe(true);
 expect(JSON.stringify(reasoningInput(b))).not.toContain('999');expect(JSON.stringify(reasoningInput(b))).toContain('current availability are not verified');
});

it('forces a campaign object and null generic draft when the eligible work is organic production',()=>{
 const schema=founderOutputSchema(reasoningInput(founderBrief({})).priorities) as any;
 expect(schema.properties.campaign.type).toBe('object');expect(schema.properties.draft.type).toBe('null');
 expect(schema.properties.campaign.properties.shots.minItems).toBe(3);expect(schema.additionalProperties).toBe(false);
});

it('returns fixed rejection labels without echoing model content',()=>{
 const b=founderBrief({}),source=b.priorities.find(p=>p.kind==='organic-production')!;
 const raw=JSON.stringify({priority_key:source.key,campaign:{caption:'PRIVATE_OUTPUT',shots:['Other children at PRIVATE_VENUE']}});
 const reason=reasoningRejection(raw,b);expect(reason).toContain('discovery link missing');expect(reason).toContain('outside the approved');expect(reason).not.toMatch(/PRIVATE/);
 expect(reasoningRejection('PRIVATE_MALFORMED',b)).toBe('Invalid JSON');
});

it('keeps an explicit approved-family storyboard short and puts cast exclusions in release checks',()=>{
 const b=founderBrief({}),source=b.priorities.find(p=>p.kind==='organic-production')!;
 const campaign={caption:'Less planning. More time together. Discover family activity ideas at gobela.sg; confirm current details with the provider.',shots:['Mother closes her planner; daughter lifts her backpack. A warm push-in catches their shared smile.','Father zips the backpack. Match cut to a ball landing in the daughter’s hands in an empty neutral space.','Mother, father and daughter share the ball. The camera settles on their smile; the official transparent logo closes the film.'],release_checks:['Only the approved family; no other children or parents in the background.','Confirm source dates and current details before any external claim.','Approve exact film, music and caption before publishing.']};
 expect(validatedReasoning(JSON.stringify({priority_key:source.key,why:'A concrete family story makes discovery easier.',steps:['Review the illustrative film.','Confirm source details.'],campaign,draft:null}),b)?.prepared_artifacts).toHaveLength(3);
});

it('withholds unverified attendance claims without leaking their wording into diagnostic labels',()=>{
 const b=founderBrief({}),source=b.priorities.find(p=>p.kind==='organic-production')!;
 const raw=JSON.stringify({priority_key:source.key,why:'Prepare the campaign.',steps:['Review the exact media.'],campaign:{caption:'This family visited PRIVATE_VENUE. Discover gobela.sg.',shots:['Mother closes a notebook.','Father packs a backpack.','Daughter catches a ball.'],release_checks:['Review all claims.']},draft:null});
 expect(validatedReasoning(raw,b)).toBeUndefined();
 expect(reasoningRejection(raw,b)).toBe('Caption implies unverified family attendance');
});
