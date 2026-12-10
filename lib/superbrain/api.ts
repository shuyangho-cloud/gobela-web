import {readSystemHealth,founderRecovery} from './system-health';
import {withCampaignReplacement} from './campaign-replacement';
import {businessContext} from './business-context';
import {reasonFounder,reasoningInput} from './founder-reasoning';
import {paymentSnapshot} from './payments';
import type {SupabaseClient} from '@supabase/supabase-js';
import {reconcileStoredAiBilling} from './paid-ai';
import {founderBrief,businessAnswer,type BusinessSnapshot} from './founder-brain';
import { authenticate, checked, command, founder } from './db';
import { actionPayload, campaignDraft, categories, choice, httpsUrl, integer, object, Problem, recommend, safeError, text, timestamp, uuid, type Listing } from './domain';
import { dispatch } from './connector';
import {assetInventory,marketingAssetResponse,publishingAssetResponse,signPublishingVideo,publishingMediaInventory} from './marketing-assets';
import {advanceInstagramReel,type InstagramAction,type InstagramCheckpoint} from './instagram';
import type {CanonicalMarketingRow} from './marketing-catalogue';
import {productionPacket} from './marketing-production';
import {marketingBriefing,campaignFromProposal,type MarketingListing} from './marketing';
import { describeRecommendations } from './assistant';

const familyTables = ['children', 'health', 'reminders', 'memory'] as const;
const canonicalCircle=()=>process.env.SUPERBRAIN_CIRCLE_CANONICAL_ENABLED==='true';
const circleTable=()=>canonicalCircle()?'gb_circle_feed':'gb_circle';
async function circleCommand(db:SupabaseClient,op:string,args:Record<string,unknown>={}){
 return checked(await db.rpc('gb_circle_command',{op,args}));
}
async function instagramStep(db:SupabaseClient,action:InstagramAction,start:boolean){
 const checkpoint:InstagramCheckpoint=async(op,args)=>checked(await db.rpc('gb_instagram_checkpoint',{op,args}));
 const progress=await advanceInstagramReel(action,start,checkpoint,(asset,sha)=>signPublishingVideo(asset,sha,db));
 if('pending' in progress)return progress;
 return command(db,action.status==='uncertain'?'reconcile':'complete',{id:action.id,...progress});
}
function nextSingaporeMorning(){const local=new Date(Date.now()+8*3600000);return new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate()+1,1)).toISOString();}
const circleFields = ()=>'id,owner_id,category,title,body,visited_on,photo_path,status,verification_kind,created_at'+(canonicalCircle()?',legacy_details':'');
function date(value: unknown) {
  const result = text(value, 'date', 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || !Number.isFinite(Date.parse(result)) || new Date(result).toISOString().slice(0,10) !== result) throw new Problem(400, 'Invalid date');
  return result;
}
function futureDate(value: unknown) {
  const result = timestamp(value, 'due time');
  if (Date.parse(result) <= Date.now()) throw new Problem(400, 'Choose a future reminder time');
  return result;
}
export async function handle(request: Request, path: string[]) {
  try {
    const { db, user } = await authenticate(request);
    const [area, resource, id] = path;
    const method = request.method;
    if (path.length > 3) throw new Problem(404, 'Route not found');
    let body: Record<string, unknown> = {};
    if (method === 'POST' || method === 'PATCH' || method === 'DELETE') {
      // Check actual streamed bytes, not only the optional Content-Length header.
      const reader = request.body?.getReader();
      let size = 0; const chunks: Uint8Array[] = [];
      if (reader) while (true) {
        const chunk = await reader.read(); if (chunk.done) break;
        size += chunk.value.length;
        if (size > 24000) { await reader.cancel(); throw new Problem(413, 'Request too large'); }
        chunks.push(chunk.value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      try { body = object(JSON.parse(size===0&&method==='DELETE'?'{}':new TextDecoder().decode(bytes))); } catch (e) { if (e instanceof Problem) throw e; throw new Problem(400, 'Invalid JSON'); }
    }
    let result: unknown;
    if (area === 'founder') {
      await founder(db, user.id);
      if(resource==='system-health') {
        if(id||!['GET','POST'].includes(method))throw new Problem(404,'Route not found');
        try {
          if(method==='GET')return Response.json({data:await readSystemHealth(db,process.env.SUPERBRAIN_WORKER_ENABLED==='true',user.id)},{headers:{'Cache-Control':'private, no-store'}});
          if(Object.keys(body).length)throw new Problem(400,'Recovery uses stored receipts only');
          await command(db,'consume',{});
          const result=await founderRecovery(user.id);
          return Response.json({data:result},{headers:{'Cache-Control':'private, no-store'}});
        }catch(error){if(error instanceof Problem)throw error;throw new Problem(503,'Health or recovery unavailable. Existing records and cost holds are preserved.');}
      }
      if(resource==='payments') {
        if(method!=='GET' || id) throw new Problem(404,'Route not found');
        return Response.json({data:await paymentSnapshot(user.id)},{headers:{'Cache-Control':'no-store'}});
      }
      if(resource==='billing-reconciliation') {
        if(method!=='POST' || id)throw new Problem(404,'Route not found');
        if(Object.keys(body).some(key=>key!=='cursor'))throw new Problem(400,'Reconciliation uses stored receipts only');
        const cursor=body.cursor===undefined?undefined:uuid(body.cursor);
        try { return Response.json({data:await reconcileStoredAiBilling(cursor)},{headers:{'Cache-Control':'no-store'}}); }
        catch { throw new Problem(503,'Billing reconciliation unavailable. Existing holds remain reserved.'); }
      }
      if(resource==='marketing-assets' && id && method==='GET')return await marketingAssetResponse(id,request.headers.get('range'),db);
      if(resource==='publishing-media'&&id&&method==='GET')return await publishingAssetResponse(id,request.headers.get('range'),db);
      if((resource==='marketing' && (method==='GET'||method==='POST'))||(resource==='marketing-production'&&method==='POST'&&id)) {
        const [listings,outcomes,campaigns,canonical,assets,publishing_assets,preparedWork]=await Promise.all([
          db.from('gb_catalogue_retrieval').select('id,title,provider,category,area,price_cents,source_url,verified_at,active').eq('active',true).order('verified_at',{ascending:false}).limit(1000),
          db.rpc('gb_campaign_results'),
          db.from('gb_campaigns').select('id,title,draft').order('created_at',{ascending:false}).limit(100),
          db.from('enrichment_classes').select('id,name,provider,is_active,trial_price,location').in('id',['minisport-explorers-1','bubbles-preschool-1','elevate-ballet-1','codeninja-scratch-1']),
          assetInventory(db),publishingMediaInventory(db),
          db.from('gb_decisions').select('id,title,state,note,proposal,updated_at').like('decision_key','ai:%').eq('proposal->>section','marketing').in('state',['prepared','done']).order('updated_at',{ascending:false}).limit(10)
        ]);
        const briefing=marketingBriefing({listings:checked(listings) as MarketingListing[],outcomes:checked(outcomes),campaigns:checked(campaigns),canonical:checked(canonical) as CanonicalMarketingRow[]});
        if(method==='POST') {
          const proposal=briefing.proposals.find(p=>p.id===(id||body.strategy_id));
          if(!proposal)throw new Problem(400,'Unknown marketing recommendation');
          // Stable UUID + ignoreDuplicates makes repeat/concurrent preparation safe.
          // Never overwrite a founder-edited brief or create a channel action here.
          checked(await db.from('gb_campaigns').upsert(campaignFromProposal(proposal),{onConflict:'id',ignoreDuplicates:true}).select());
          const saved=checked(await db.from('gb_campaigns').select('*').eq('id',proposal.campaignId).single());
          if(resource==='marketing-production') {
            const packet=productionPacket(proposal,saved);
            result=checked(await db.rpc('gb_save_marketing_packet',{target_campaign:saved.id,production_packet:packet}));
          } else result=saved;
        } else result={...briefing,assets,publishing_assets,prepared_work:checked(preparedWork).map((row:any)=>({id:row.id,title:row.title,state:row.state,updated_at:row.updated_at,note:typeof row.note==='string'?row.note.slice(0,1000):'',artifacts:withCampaignReplacement(Array.isArray(row.proposal?.prepared_artifacts)?row.proposal.prepared_artifacts.filter((a:any)=>typeof a?.title==='string'&&typeof a?.body==='string').slice(0,5).map((a:any)=>({title:a.title.slice(0,300),body:a.body.slice(0,4000),status:typeof a.status==='string'?a.status.slice(0,300):'Internal draft — review before external use'})):[])})),saved_packet:checked(campaigns).find(c=>c.id==='af240001-2026-4024-8024-000000000001')?.draft?.production_packet??null};
      } else if(resource==='results' && method==='GET') {
        result={campaigns:checked(await db.rpc('gb_campaign_results')),coverage:'Only explicitly linked enquiries and booking outcomes. Ad impressions, clicks and unlinked bookings are not attributed.'};
      } else if(resource==='legacy-moderate' && method==='POST') {
        if(typeof body.hidden!=='boolean')throw new Problem(400,'Moderation choice required');
        result=checked(await db.rpc('gb_moderate_legacy_review',{target_review:text(body.review_id,'legacy review id',200),hide:body.hidden}));
      } else if(resource==='circle-cleanup'&&method==='POST') {
        if(!canonicalCircle())throw new Problem(503,'Canonical Circle is not enabled');
        const jobs=await circleCommand(db,'cleanup_list') as {id:string;photo_path:string}[];
        let cleaned=0,failed=0;
        for(const job of jobs.slice(0,25)){
          try{checked(await db.storage.from('gb-circle').remove([job.photo_path]));await circleCommand(db,'cleanup_complete',{id:job.id});cleaned++;}
          catch{failed++;}
        }
        result={cleaned,failed,remaining_at_least:Math.max(0,jobs.length-cleaned)};
      } else if(resource==='legacy-circle' && method==='GET') {
        result={reviews:canonicalCircle()?[]:checked(await db.from('gobela_reviews').select('id,type,tip,is_hidden,posted_at').order('posted_at',{ascending:false}).limit(100)),reports:canonicalCircle()?[]:checked(await db.from('user_reports').select('id,review_id,reason,status,created_at').limit(100)),flags:checked(await db.from('review_flags').select('review_id,reason,flagged_at').limit(100))};
      } else if(resource==='reason' && method==='POST' && !id) {
        if(Object.keys(body).length)throw new Problem(400,'Reasoning uses verified business context only');
        await command(db,'consume',{});
        const context=await businessContext(db),request=reasoningInput(context.brain);
        const saved=context.records.decisions.find(d=>d.decision_key===request.key);
        if(saved){result={decision:saved,reused:true,scope:'Saved internal AI draft only; no new model request.'};}
        else {
          const proposal=await reasonFounder(context.brain,user.id);
          if(!proposal)throw new Problem(503,'Live reasoning unavailable or output unverified. Check AI configuration, privacy evidence and budget controls. Existing cost holds remain reserved.');
          result={decision:checked(await db.rpc('gb_record_brain_decision',{proposal_json:proposal,operation:'prepare',decision_note:'AI-prepared internal draft; no external action or verified business outcome.',defer_to:null})),reused:false,scope:'Internal draft and task saved. No messages, publication or channel approval.'};
        }
      } else if(resource==='brain' && method==='POST') {
        const operation=choice(body.operation,['prepare','dismiss','defer','done','restore'] as const,'decision operation');
        const context=await businessContext(db);
        const key=body.key===undefined?undefined:text(body.key,'priority key',100);
        const restored=operation==='restore'&&key?context.records.decisions.find(d=>d.decision_key===key)?.proposal:undefined;
        const priorities=restored?[restored]:key?context.brain.priorities.filter(p=>p.key===key):operation==='prepare'?context.brain.priorities.slice(0,3):[];
        if(!priorities.length)throw new Problem(409,'This priority changed. Refresh the brief before preparing it.');
        const decisions=[];
        for(const priority of priorities){
          decisions.push(checked(await db.rpc('gb_record_brain_decision',{proposal_json:priority,operation,decision_note:operation==='done'?'Internal checklist marked complete; underlying enquiry, channel and partner records were not changed.':typeof body.note==='string'?text(body.note,'decision note',1000):'',defer_to:operation==='defer'?nextSingaporeMorning():null})));
        }
        result={decisions,scope:'Internal business work only. No external action was requested.'};
      } else if (resource === 'ask' && method === 'POST') {
        await command(db,'consume',{});
        const question=text(body.question,'question',1000);
        const context=await businessContext(db);
        result={...businessAnswer(question,context.brain,context.records.knowledge as Parameters<typeof businessAnswer>[2],context.canonical),coverage:context.brain.coverage};
      } else if (resource === 'summary' && method === 'GET') {
        const [context,jobs]=await Promise.all([businessContext(db),process.env.SUPERBRAIN_INSTAGRAM_ADAPTER_ENABLED==='true'?db.from('gb_instagram_jobs').select('action_id,phase,next_check_at,checks,media_id').order('updated_at',{ascending:false}).limit(100):Promise.resolve({data:[],error:null})]);
        result={records:{...context.records,instagram_jobs:checked(jobs)},brain:context.brain,coverage:context.brain.coverage,circle_canonical:canonicalCircle()};
      } else if (resource === 'circle' && method === 'GET') {
        result = checked(await db.from(circleTable()).select(circleFields()).order('created_at', { ascending: false }).limit(100));
      } else if (resource === 'briefing' && method === 'GET') {
        const context=await businessContext(db);
        result={tasks:context.records.tasks.filter(r=>r.status!=='done'),approvals:context.records.actions.filter(r=>r.status==='pending'),overdue_partners:context.records.partners.filter(r=>r.stage!=='closed'&&r.due_at&&Date.parse(r.due_at)<=Date.now()),brain:context.brain,generated_at:context.brain.generated_at};
      } else if (resource === 'controls' && method === 'POST') {
        if (typeof body.paused !== 'boolean' || typeof body.execution_enabled !== 'boolean') throw new Problem(400, 'Invalid controls');
        result = await command(db, 'controls', { paused: body.paused, execution_enabled: body.execution_enabled, daily_budget_cents: integer(body.daily_budget_cents,'budget') });
      } else if (resource === 'actions' && method === 'POST') {
        result = await command(db, 'request', { payload: actionPayload(body.payload), reserved_cents: integer(body.reserved_cents,'maximum cost') });
      } else if (resource === 'actions' && method === 'PATCH' && id) {
        const op = choice(body.operation, ['approve','reject','execute','reconcile','continue_instagram'] as const,'operation');
        if(op==='continue_instagram'){
          if(process.env.SUPERBRAIN_INSTAGRAM_ADAPTER_ENABLED!=='true')throw new Problem(503,'Instagram publication disabled');
          const action=checked(await db.from('gb_actions').select('*').eq('id',uuid(id)).single());
          result=await instagramStep(db,action,false);
        } else if (op === 'execute') {
          if (process.env.SUPERBRAIN_EXECUTION_ENABLED !== 'true' || (!['test','meta'].includes(process.env.SUPERBRAIN_ADAPTER_MODE || '') && (!process.env.SUPERBRAIN_DISPATCH_URL || !process.env.SUPERBRAIN_DISPATCH_SECRET))) throw new Problem(503, 'Execution disabled');
          const candidate=checked(await db.from('gb_actions').select('*').eq('id',uuid(id)).single());
          const instagram=process.env.SUPERBRAIN_ADAPTER_MODE==='meta'&&candidate.payload?.channel==='instagram';
          if(instagram&&(process.env.SUPERBRAIN_INSTAGRAM_ADAPTER_ENABLED!=='true'||!actionPayload(candidate.payload).media?.reuse_approved))throw new Problem(503,'Reviewed Instagram media and adapter configuration required');
          const action = await command(db, 'claim', { id: uuid(id) });
          if(instagram){try{result=await instagramStep(db,action,true);}catch(error){await command(db,'uncertain',{id}).catch(()=>undefined);throw error;}}
          else try {
            const receipt = await dispatch(action);
            result = await command(db, 'complete', { id, ...receipt });
          } catch {
            // An interrupted request may remain executing. Neither state is retryable.
            await command(db, 'uncertain', { id }).catch(() => undefined);
            throw new Problem(502, 'Outcome uncertain. Check the channel receipt and reconcile this action; do not resend.');
          }
        } else result = await command(db, op, { id: uuid(id), ...(op === 'reconcile' ? { receipt_id: text(body.receipt_id,'receipt',500), actual_cost_cents: integer(body.actual_cost_cents,'actual cost') } : {}) });
      } else if (resource === 'moderate' && method === 'POST') {
        const args={id:uuid(body.id),status:choice(body.status,['published','hidden'] as const,'moderation status')};
        result=canonicalCircle()?await circleCommand(db,'moderate',args):await command(db,'moderate',args);
      } else if (resource === 'verify-review' && method === 'POST') {
        const args={id:uuid(body.id),kind:choice(body.kind,['booking','attendance'] as const,'evidence type'),evidence:text(body.evidence,'evidence',1000)};
        result=canonicalCircle()?await circleCommand(db,'verify',args):await command(db,'verify_review',args);
      } else if (resource && ['knowledge','catalogue','partners','tasks','campaigns','clinics'].includes(resource) && (method === 'POST' || (method === 'PATCH' && !!id && !['partners','tasks'].includes(resource)))) {
        let row: Record<string, unknown>;
        if (resource === 'knowledge') row = { title: text(body.title,'title',200), content: text(body.content,'content',10000), scope: choice(body.scope,['public','business'] as const,'scope'), source_url: httpsUrl(body.source_url), verified_at: timestamp(body.verified_at,'verification time') };
        else if (resource === 'catalogue') {
          const min = integer(body.min_age,'minimum age',0,100); const max = integer(body.max_age,'maximum age',min,100);
          row = { title: text(body.title,'title',200), provider: text(body.provider,'provider',200), category: choice(body.category,categories,'category'), area: text(body.area,'area',200), min_age: min,max_age: max,price_cents: integer(body.price_cents,'price'), source_url: httpsUrl(body.source_url),verified_at: timestamp(body.verified_at,'verification time'),active: true };
          if(body.legacy_id)row.legacy_id=text(body.legacy_id,'legacy listing id',200);
          if(body.min_age_months !== undefined || body.max_age_months !== undefined){
            const minMonths=integer(body.min_age_months,'minimum months',0,1200);
            row.min_age_months=minMonths;row.max_age_months=integer(body.max_age_months,'maximum months',minMonths,1200);
          }
        } else if (resource === 'partners') row = { name: text(body.name,'name',200),contact: typeof body.contact === 'string' ? body.contact.slice(0,300) : '',stage: choice(body.stage || 'prospect',['prospect','contacted','interested','onboarding','active','closed'] as const,'stage'),next_action: typeof body.next_action === 'string' ? body.next_action.slice(0,1000) : '',due_at: body.due_at ? timestamp(body.due_at,'due time') : null };
        else if (resource === 'tasks') row = { title: text(body.title,'title',300),status:'open',due_at: body.due_at ? timestamp(body.due_at,'due time') : null };
        else if (resource === 'clinics') row = { name: text(body.name,'name',200),specialty:text(body.specialty,'specialty',200),area:text(body.area,'area',200),source_url:httpsUrl(body.source_url),verified_at:timestamp(body.verified_at,'verification time') };
        else {
          const input = { title:text(body.title,'title',200),audience:text(body.audience,'audience',300),category:choice(body.category,categories,'category'),objective:text(body.objective,'objective',1000) };
          row = { ...input,draft:campaignDraft(input) };
        }
        result = checked(await (method === 'PATCH' ? db.from(`gb_${resource}`).update(row).eq('id',uuid(id)) : db.from(`gb_${resource}`).insert(row)).select().single());
      } else if (resource === 'tasks' && id && method === 'PATCH') {
        result = checked(await db.from('gb_tasks').update({ status:choice(body.status,['open','doing','done'] as const,'status') }).eq('id',uuid(id)).select().single());
      } else if (resource === 'partners' && id && method === 'PATCH') {
        result = checked(await db.from('gb_partners').update({ stage:choice(body.stage,['prospect','contacted','interested','onboarding','active','closed'] as const,'stage'),next_action:text(body.next_action,'next action',1000),due_at:body.due_at ? timestamp(body.due_at,'due time') : null }).eq('id',uuid(id)).select().single());
      } else if (resource === 'enquiries' && id && method === 'PATCH') {
        result = checked(await db.from('gb_enquiries').update({ status:choice(body.status,['new','contacted','resolved'] as const,'status') }).eq('id',uuid(id)).select().single());
      } else throw new Problem(404,'Route not found');
    } else if (area === 'parent') {
      if (resource === 'consent' && method === 'POST') {
        if(typeof body.granted!=='boolean')throw new Problem(400,'Consent choice required');
        result=checked(await db.from('gb_family_consent').upsert({owner_id:user.id,version:'2026-10-23',granted:body.granted,updated_at:new Date().toISOString()}).select().single());
      } else if (resource === 'consent' && method === 'GET') {
        result=checked(await db.from('gb_family_consent').select('*').eq('owner_id',user.id));
      } else if (resource === 'recommend' && method === 'POST') {
        await command(db,'consume',{});
        const months=body.age_months === undefined ? undefined : integer(body.age_months,'age in months',0,1200);
        if(months !== undefined && body.age !== undefined && Math.floor(months/12)!==body.age)throw new Problem(400,'Age fields disagree');
        const filters = { age: months === undefined ? integer(body.age,'age',0,100) : Math.floor(months/12),age_months:months,budget_cents: integer(body.budget_cents,'budget'),area: typeof body.area === 'string' ? body.area.slice(0,100) : undefined,category:body.category ? choice(body.category,categories,'category') : undefined };
        // Filter before limiting so an unrelated first page cannot hide eligible records.
        let query = db.from('gb_catalogue_retrieval').select('*').eq('active',true).lte('min_age_months',months ?? filters.age*12).gte('max_age_months',months ?? filters.age*12).lte('price_cents',filters.budget_cents).gte('verified_at',new Date(Date.now()-30*86400000).toISOString()).lte('verified_at',new Date().toISOString()).order('price_cents');
        if (filters.category) query = query.eq('category',filters.category);
        const rows = checked(await query.limit(1000)) as Listing[];
        const listings = recommend(rows,filters);
        result = { listings, reply:await describeRecommendations(typeof body.question === 'string' ? body.question.slice(0,1000) : 'Find family activities',listings),coverage:'Up to 1000 eligible records checked. Availability is not connected.' };
      } else if(resource==='bookings' && id && method==='PATCH') {
        await command(db,'consume',{});
        const enquiryId=uuid(body.enquiry_id);
        const enquiry=checked(await db.from('gb_enquiries').select('listing_id').eq('id',enquiryId).eq('owner_id',user.id).single());
        const listing=checked(await db.from('gb_catalogue').select('legacy_id').eq('id',enquiry.listing_id).single());
        if(!listing.legacy_id)throw new Problem(409,'This enquiry has no existing booking listing');
        result=checked(await db.from('trial_bookings').update({superbrain_enquiry_id:enquiryId}).eq('id',uuid(id)).eq('profile_id',user.id).eq('event_id',listing.legacy_id).or(`superbrain_enquiry_id.is.null,superbrain_enquiry_id.eq.${enquiryId}`).select('id,superbrain_enquiry_id').single());
      } else if (resource === 'enquiries' && method === 'POST') {
        await command(db,'consume',{});
        result = await command(db,'enquire',{ listing_id:uuid(body.listing_id),message:text(body.message,'message',2000),tracking_code:typeof body.tracking_code === 'string' ? body.tracking_code.slice(0,100) : null });
      } else if (resource === 'knowledge' && method === 'GET') result = checked(await db.from('gb_knowledge').select('id,title,content,source_url,verified_at').eq('scope','public').limit(100));
      else if (resource === 'clinics' && method === 'GET') result = checked(await db.from('gb_clinics').select('*').limit(100));
      else if (resource === 'export' && method === 'GET') {
        const data = await Promise.all(familyTables.map(async table => [table,checked(await db.from(`gb_${table}`).select('*').eq('owner_id',user.id))]));
        result = { exported_at:new Date().toISOString(),...Object.fromEntries(data),consent:checked(await db.from('gb_family_consent').select('*').eq('owner_id',user.id)) };
      } else if (resource && familyTables.includes(resource as typeof familyTables[number])) {
        const table = `gb_${resource}`;
        if (method === 'GET') result = checked(await db.from(table).select('*').eq('owner_id',user.id).limit(500));
        else if (method === 'DELETE' && id) { checked(await db.from(table).delete().eq('id',uuid(id)).eq('owner_id',user.id).select('id').single()); result={ deleted:true }; }
        else if (method === 'PATCH' && id && resource === 'reminders') {
          if (typeof body.completed !== 'boolean') throw new Problem(400,'Invalid completion');
          result=checked(await db.from(table).update({completed:body.completed}).eq('id',uuid(id)).eq('owner_id',user.id).select().single());
        } else if (method === 'POST' || (method === 'PATCH' && id && resource !== 'reminders')) {
          let row: Record<string,unknown> = {owner_id:user.id};
          if (resource === 'children') {
            const birth = date(body.birth_date); if (birth > new Date().toISOString().slice(0,10)) throw new Problem(400,'Birth date cannot be in the future');
            row={...row,name:text(body.name,'name',100),birth_date:birth};
          } else if (resource === 'memory') {
            if (body.consent !== true) throw new Problem(400,'Choose to save this preference first');
            row={...row,fact:text(body.fact,'preference',300)};
          } else if (resource === 'health') {
            const kind=choice(body.kind,['height_cm','weight_kg','milestone','note'] as const,'record type');
            const value=text(body.value,'value',1000);
            if ((kind === 'height_cm' || kind === 'weight_kg') && (!Number.isFinite(Number(value)) || Number(value)<=0 || Number(value)>500)) throw new Problem(400,'Invalid measurement');
            row={...row,child_id:uuid(body.child_id),kind,value,recorded_at:timestamp(body.recorded_at,'recorded time')};
          } else {
            const zone=text(body.timezone || 'Asia/Singapore','time zone',100);
            try { new Intl.DateTimeFormat('en',{timeZone:zone}); } catch { throw new Problem(400,'Invalid time zone'); }
            row={...row,child_id:uuid(body.child_id),title:text(body.title,'reminder',300),due_at:futureDate(body.due_at),timezone:zone,kind:choice(body.kind,['vaccination','health_check','medication','appointment'] as const,'reminder type')};
          }
          result=checked(await (method === 'PATCH' ? db.from(table).update(row).eq('id',uuid(id)).eq('owner_id',user.id) : db.from(table).insert(row)).select().single());
        } else throw new Problem(404,'Route not found');
      } else throw new Problem(404,'Route not found');
    } else if (area === 'circle') {
      if(process.env.SUPERBRAIN_CIRCLE_PREVIEW_ENABLED!=='true')throw new Problem(503,'Use the existing GoBela Circle while the new experience is under review');
      if (resource === 'upload' && method === 'POST') {
        const extension=choice(body.extension,['jpg','png','webp'] as const,'image format');
        if(canonicalCircle())result=await circleCommand(db,'upload',{extension});
        else{await command(db,'consume',{});const path=`${user.id}/${crypto.randomUUID()}.${extension}`;result=checked(await db.storage.from('gb-circle').createSignedUploadUrl(path));}
      } else if(resource==='upload'&&method==='DELETE') {
        const path=text(body.path,'photo path',300);
        if(!new RegExp(`^${user.id}/[0-9a-f-]+\\.(jpg|png|webp)$`).test(path))throw new Problem(403,'Own upload required');
        const attached=checked(await db.from(circleTable()).select('id').eq('photo_path',path).limit(1));
        if(attached.length)throw new Problem(409,'Delete the attached post to remove this photo');
        checked(await db.storage.from('gb-circle').remove([path]));
        result=canonicalCircle()?await circleCommand(db,'discard_upload',{path}):{deleted:true};
      } else if (resource === 'photo' && method === 'POST') {
        const path=text(body.path,'photo path',300);
        result=checked(await db.storage.from('gb-circle').createSignedUrl(path,60));
      } else if (resource === 'posts' && method === 'GET') result={posts:checked(await db.from(circleTable()).select(circleFields()).order('created_at',{ascending:false}).limit(100)),votes:canonicalCircle()?await circleCommand(db,'counts'):await command(db,'vote_counts',{}),canonical:canonicalCircle()};
      else if (resource === 'posts' && method === 'POST') {
        await command(db,'consume',{});
        // Photos use the separate authenticated upload endpoint; arbitrary URLs are rejected.
        const photo = body.photo_path ? text(body.photo_path,'photo path',300) : null;
        if (photo && !new RegExp(`^${user.id}/[0-9a-f-]+\\.(jpg|png|webp)$`).test(photo)) throw new Problem(400,'Invalid photo path');
        const row={category:choice(body.category,categories,'category'),title:text(body.title,'title',200),body:text(body.body,'review',3000),visited_on:body.visited_on ? date(body.visited_on) : null,photo_path:photo};
        result=canonicalCircle()?await circleCommand(db,'create',row):checked(await db.from('gb_circle').insert({...row,owner_id:user.id,status:'pending'}).select(circleFields()).single());
      } else if (resource === 'posts' && id && method === 'DELETE') {
        const target=uuid(id);
        const own=checked(await db.from(circleTable()).select('id,photo_path').eq('id',target).eq('owner_id',user.id).single());
        if(own.photo_path)checked(await db.storage.from('gb-circle').remove([own.photo_path]));
        if(canonicalCircle())result=await circleCommand(db,'delete',{id:target});
        else {checked(await db.from('gb_circle').delete().eq('id',target).eq('owner_id',user.id).select('id').single());result={deleted:true};}
      }
      else if (resource === 'votes' && id && method === 'POST') result=canonicalCircle()?await circleCommand(db,'vote',{id:uuid(id),helpful:true}):checked(await db.from('gb_votes').upsert({post_id:uuid(id),owner_id:user.id},{onConflict:'post_id,owner_id',ignoreDuplicates:true}).select());
      else if (resource === 'votes' && id && method === 'DELETE') {if(canonicalCircle())result=await circleCommand(db,'vote',{id:uuid(id),helpful:false});else{checked(await db.from('gb_votes').delete().eq('post_id',uuid(id)).eq('owner_id',user.id).select());result={deleted:true};}}
      else if (resource === 'reports' && id && method === 'POST') result=canonicalCircle()?await circleCommand(db,'report',{id:uuid(id),reason:text(body.reason,'reason',1000)}):checked(await db.from('gb_reports').insert({post_id:uuid(id),owner_id:user.id,reason:text(body.reason,'reason',1000)}).select().single());
      else if (resource === 'consents' && id && method === 'POST') {
        if (typeof body.granted !== 'boolean') throw new Problem(400,'Invalid consent');
        result=canonicalCircle()?await circleCommand(db,'consent',{id:uuid(id),purpose:text(body.purpose,'specific marketing use',300),granted:body.granted}):checked(await db.from('gb_consents').upsert({post_id:uuid(id),owner_id:user.id,purpose:text(body.purpose,'specific marketing use',300),granted:body.granted},{onConflict:'post_id,owner_id,purpose'}).select().single());
      } else throw new Problem(404,'Route not found');
    } else throw new Problem(404,'Route not found');
    return Response.json({data:result},{headers:{'Cache-Control':'no-store'}});
  } catch (error) {
    const safe=safeError(error);
    return Response.json({error:safe.message},{status:safe.status,headers:{'Cache-Control':'no-store'}});
  }
}
