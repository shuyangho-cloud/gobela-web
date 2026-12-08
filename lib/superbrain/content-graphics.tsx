import {ImageResponse} from 'next/og';
import sharp from 'sharp';
import type {SupabaseClient} from '@supabase/supabase-js';
import {marketingAssetResponse} from './marketing-assets';
import {readContentDay,reviewRpc,singaporeDay,uploadContentImage,type ContentSource} from './content-review';
const sources:ContentSource[]=[{label:'GoBela editorial concept — no provider availability claim',url:'https://gobela.sg/',checked_at:null}];
export const dailyVisualPlans=[
 {title:'One less weekend to plan',caption:'One less weekend to plan. One more moment together. Discover family activity ideas at gobela.sg. Confirm current fees, venue and availability with the provider before booking.',sources,slides:[{eyebrow:'MAKE ROOM FOR TOGETHER',headline:'Less planning.\nMore possibility.',detail:'One small family adventure starts here.',art:'backpack'},{eyebrow:'YOUR NEXT SMALL STEP',headline:'Choose the moment.\nCheck the details.',detail:'Browse an idea. Confirm fees, venue and availability. Then make room for family time.',art:'checklist'}]},
 {title:'Ten minutes of shared play',caption:'A ball. A little space. Ten minutes together. Try a gentle rolling game in a safe space with your family, and discover more shared activity ideas at gobela.sg.',sources,slides:[{eyebrow:'A SMALL MOMENT, TOGETHER',headline:'One ball.\nYour own little game.',detail:'A simple shared-play idea for a quiet moment.',art:'ball'},{eyebrow:'KEEP IT SIMPLE',headline:'Roll. Return.\nShare a smile.',detail:'Choose a safe, clear space. Keep the game gentle and suited to your family.',art:'ball'}]},
 {title:'Before you choose a class',caption:'Before you choose a class, check the practical details: age fit, venue, total fees and booking or refund terms. Discover ideas at gobela.sg, then confirm current details with the provider.',sources,slides:[{eyebrow:'FIND A BETTER FAMILY FIT',headline:'A little clarity\nbefore you book.',detail:'The practical questions that make activity discovery easier.',art:'checklist'},{eyebrow:'YOUR SAVEABLE CHECKLIST',headline:'Age fit. Venue.\nFees. Terms.',detail:'Confirm the current details with the provider. An activity idea is not a confirmed booking.',art:'backpack'}]}
] as const;
function Illustration({art}:{art:string}){
 return <svg width="560" height="510" viewBox="0 0 560 510"><circle cx="285" cy="270" r="210" fill="#f4bb73" opacity=".22"/><path d="M40 415 Q130 345 205 425 T490 400" fill="none" stroke="#ed9c59" strokeWidth="7" strokeDasharray="12 16"/>{art==='backpack'?<g><path d="M230 115 Q230 48 310 68 Q350 75 350 120" fill="none" stroke="#124e4c" strokeWidth="22"/><rect x="145" y="113" width="280" height="315" rx="76" fill="#177b76"/><path d="M170 230 Q285 155 405 230" fill="none" stroke="#d9f0df" strokeWidth="14"/><rect x="190" y="282" width="190" height="108" rx="30" fill="#e9a45a"/><path d="M210 307 H355" stroke="#754922" strokeWidth="8"/><circle cx="355" cy="324" r="9" fill="#fff8ea"/><path d="M145 220 L108 230 L98 362 L143 370 M425 220 L462 230 L472 362 L427 370" fill="#124e4c"/></g>:art==='ball'?<g><circle cx="285" cy="260" r="162" fill="#e99551" stroke="#124e4c" strokeWidth="10"/><path d="M125 260 H447 M285 98 V422 M180 135 Q330 260 180 385 M390 135 Q240 260 390 385" fill="none" stroke="#124e4c" strokeWidth="9"/><ellipse cx="285" cy="460" rx="175" ry="18" fill="#124e4c" opacity=".12"/></g>:<g><rect x="145" y="80" width="285" height="355" rx="32" fill="#fffdf7" stroke="#124e4c" strokeWidth="9"/><rect x="215" y="58" width="145" height="50" rx="18" fill="#177b76"/>{[170,260,350].map(y=><g key={y}><rect x="184" y={y-25} width="43" height="43" rx="9" fill="#e1efe6"/><path d={`M191 ${y-5} l10 12 l20 -26`} fill="none" stroke="#177b76" strokeWidth="7"/><path d={`M253 ${y-10} H385 M253 ${y+12} H350`} stroke="#b3c9c2" strokeWidth="9"/></g>)}</g>}</svg>;
}
export async function renderContentGraphic(slide:{eyebrow:string;headline:string;detail:string;art:string},logo:Uint8Array,position:number){
 const compact=await sharp(logo).resize(112,112,{fit:'contain'}).png().toBuffer();
 const response=new ImageResponse(<div style={{display:'flex',flexDirection:'column',width:'100%',height:'100%',background:'#fff9ef',color:'#153f3d',padding:78,fontFamily:'sans-serif'}}>
  <div style={{display:'flex',fontSize:25,letterSpacing:4,color:'#25776f'}}>{slide.eyebrow}</div>
  <div style={{display:'flex',fontSize:81,lineHeight:1.08,fontWeight:700,whiteSpace:'pre-line',marginTop:32}}>{slide.headline}</div>
  <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:570}}><Illustration art={slide.art}/></div>
  <div style={{display:'flex',fontSize:31,lineHeight:1.45,maxWidth:860}}>{slide.detail}</div>
  <div style={{display:'flex',marginTop:'auto',alignItems:'center',justifyContent:'space-between',borderTop:'2px solid #d7e2d7',paddingTop:28}}><img src={`data:image/png;base64,${compact.toString('base64')}`} width={100} height={100} alt="GoBela"/><div style={{display:'flex',fontSize:25}}>gobela.sg</div><div style={{display:'flex',fontSize:24,color:'#4a7771'}}>0{position} / 02</div></div>
 </div>,{width:1080,height:1350});
 return new Uint8Array(await response.arrayBuffer());
}
export async function prepareDailyContent(db:SupabaseClient){
 const date=singaporeDay(),lease=await reviewRpc(db,'ensure_day',{date});
 if(!lease.acquired)return readContentDay(db,date);
 try{
 const logoResponse=await marketingAssetResponse('logo',null,db),logo=new Uint8Array(await logoResponse.arrayBuffer());
 const day=await readContentDay(db,date);
 for(const post of day.posts){if(post.latest_version_id)continue;const plan=dailyVisualPlans[post.slot-1];const media=[];
  for(let i=0;i<plan.slides.length;i++){const bytes=await renderContentGraphic(plan.slides[i],logo,i+1);media.push((await uploadContentImage(db,bytes,'graphic-template')).id);}
  await reviewRpc(db,'revise',{post_id:post.id,expected_version:null,title:plan.title,caption:plan.caption,sources:plan.sources,media,feedback:'Initial application-rendered graphic draft; no paid generation or publication.'});
 }
 await reviewRpc(db,'finish_day',{day_id:lease.id,lease:lease.lease});return readContentDay(db,date);
 }catch(e){await reviewRpc(db,'release_day',{day_id:lease.id,lease:lease.lease}).catch(()=>undefined);throw e;}
}
