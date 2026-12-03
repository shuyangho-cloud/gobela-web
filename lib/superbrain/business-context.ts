import type {SupabaseClient} from '@supabase/supabase-js';
import {checked} from './db';
import {founderBrief,type BusinessSnapshot} from './founder-brain';
import type {CanonicalMarketingRow} from './marketing-catalogue';
import {operationalFacts} from './operational-readiness';
const canonicalCircle=()=>process.env.SUPERBRAIN_CIRCLE_CANONICAL_ENABLED==='true';
const founderTables = ['knowledge', 'catalogue', 'partners', 'tasks', 'campaigns', 'actions', 'audit', 'enquiries', 'control', 'reports', 'consents', 'decisions'] as const;
export async function businessContext(db:SupabaseClient){
 const [collections,canonical,legacy]=await Promise.all([
  Promise.all(founderTables.map(async table=>{
   const source=canonicalCircle()&&table==='reports'?'gb_circle_report_feed':canonicalCircle()&&table==='consents'?'gb_circle_consent_feed':`gb_${table}`;
   let query=db.from(source).select('*');
   if(table!=='control')query=query.order(table==='decisions'?'updated_at':['catalogue','knowledge'].includes(table)?'verified_at':'created_at',{ascending:false});
   return [table,checked(await query.limit(100))] as const;
  })),
  db.from('enrichment_classes').select('id,name,provider,is_active,trial_price,location').in('id',['minisport-explorers-1','bubbles-preschool-1','elevate-ballet-1','codeninja-scratch-1']),
  canonicalCircle()?Promise.resolve({data:[],error:null}):db.from('user_reports').select('id,review_id,status,created_at').eq('status','open').limit(100)
 ]);
 const records={...Object.fromEntries(collections),legacy_reports:checked(legacy)} as BusinessSnapshot;
 const brain=founderBrief(records,checked(canonical) as CanonicalMarketingRow[],Date.now(),/^http:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(process.env.NEXT_PUBLIC_SUPABASE_URL??'')?'Local development — business counts include test fixtures.':'Connected business records — coverage limits apply.');
 brain.facts.push(...operationalFacts(process.env));
 return {records,canonical:checked(canonical) as CanonicalMarketingRow[],brain};
}
