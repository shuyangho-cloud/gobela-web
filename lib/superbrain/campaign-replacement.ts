import {editorialCampaign} from './editorial-campaign';
import {campaignReviewBlockers} from './campaign-review';
type Artifact={title:string;body:string;status:string};
export const replacementTitle='Recommended editorial replacement';
const status='Application-prepared editorial replacement — exact media and publication approval pending';
/** No model call, provider claim, source invention or publication authority. */
export function editorialReplacementArtifacts(reasons:string[]):Artifact[]{
 return [
  {title:'Campaign caption',body:editorialCampaign.caption,status},
  {title:'Shot-by-shot storyboard',body:editorialCampaign.shots.map((s,i)=>`${i+1}. ${s}`).join('\n'),status},
  {title:'Release checks',body:editorialCampaign.checks.map((s,i)=>`${i+1}. ${s}`).join('\n'),status},
  {title:'Replacement review',body:`Use this editorial version for the next review. The rejected model draft is not approved.\n${reasons.join('\n')}\nNext action: inspect existing approved footage for this sequence; keep source facts in a separate companion card. No new generation spend or publication is requested.`,status}
 ];
}
/** Preserve historical artifacts and founder edits; derive one replacement on read. */
export function withCampaignReplacement(artifacts:Artifact[]):Artifact[]{
 const reasons=campaignReviewBlockers(artifacts);
 if(!reasons.length||artifacts.some(a=>a.title===replacementTitle||a.title.startsWith('Codex editorial refinement —')))return artifacts;
 const replacement=editorialReplacementArtifacts(reasons);
 return [...artifacts,{title:replacementTitle,status,body:replacement.map(a=>`${a.title}\n${a.body}`).join('\n\n')}];
}
