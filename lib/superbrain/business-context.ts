import type {SupabaseClient} from '@supabase/supabase-js';
import {checked} from './db';
import {founderBrief,type BusinessSnapshot} from './founder-brain';
import type {CanonicalMarketingRow} from './marketing-catalogue';
import {operationalFacts} from './operational-readiness';
const canonicalCircle=()=>process.env.SUPERBRAIN_CIRCLE_CANONICAL_ENABLED==='true';
const founderTables = ['knowledge', 'catalogue', 'partners', 'tasks', 'campaigns', 'actions', 'audit', 'enquiries', 'control', 'reports', 'consents', 'decisions'] as const;
export async function businessContext(db:SupabaseClient){
 const [collections,canonical,legacy,jobs]=await Promise.all([
  Promise.all(founderTables.map(async table=>{
   const source=canonicalCircle()&&table==='reports'?'gb_circle_report_feed':canonicalCircle()&&table==='consents'?'gb_circle_consent_feed':`gb_${table}`;
   let query=db.from(source).select('*');
   if(table!=='control')query=query.order(table==='decisions'?'updated_at':['catalogue','knowledge'].includes(table)?'verified_at':'created_at',{ascending:false});
   return [table,checked(await query.limit(100))] as const;
  })),
  db.from('enrichment_classes').select('id,name,provider,is_active,trial_price,location').in('id',['minisport-explorers-1','bubbles-preschool-1','elevate-ballet-1','codeninja-scratch-1']),
  canonicalCircle()?Promise.resolve({data:[],error:null}):db.from('user_reports').select('id,review_id,status,created_at').eq('status','open').limit(100),
  process.env.SUPERBRAIN_WORKER_ENABLED==='true'?db.from('gb_brain_jobs').select('id,status,phase,attempts,blocker,updated_at').order('updated_at',{ascending:false}).limit(3):Promise.resolve({data:[],error:null})
 ]);
 const records={...Object.fromEntries(collections),legacy_reports:checked(legacy)} as BusinessSnapshot;
 const brain=founderBrief(records,checked(canonical) as CanonicalMarketingRow[],Date.now(),/^http:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(process.env.NEXT_PUBLIC_SUPABASE_URL??'')?'Local development — business counts include test fixtures.':'Connected business records — coverage limits apply.');
 brain.facts.push(...operationalFacts(process.env));
 if(process.env.SUPERBRAIN_WORKER_ENABLED==='true'){
  const latest=jobs.data?.[0],paused=records.control.some(r=>r.paused);
  brain.facts.push({id:'internal-worker',title:'Scheduled internal worker',content:jobs.error?'Worker status unavailable. Do not assume automation is operating.':latest?`${paused?'Paused. ':''}Latest job: ${latest.status}; phase ${latest.phase}; attempts ${latest.attempts}. ${latest.blocker||'No blocker recorded.'} Updated ${latest.updated_at}. An uncertain job is not retried automatically; its budget hold remains until reconciled.`:`${paused?'Paused. ':''}No worker job is recorded yet; no completed automated draft is verified.`});
 }
 return {records,canonical:checked(canonical) as CanonicalMarketingRow[],brain};
}
