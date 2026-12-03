type Artifact={title:string;body:string};
/** Conservative text checks, never a substitute for cast/frame/source approval. */
export function campaignReviewBlockers(artifacts:Artifact[]=[]):string[]{
 const caption=artifacts.find(a=>a.title==='Campaign caption');
 if(!caption)return [];
 const blockers:string[]=[];
 const storyboard=artifacts.find(a=>a.title==='Shot-by-shot storyboard');
 if(!/\bgobela\.sg\b/i.test(caption.body))blockers.push('The caption needs a GoBela discovery link.');
 if(!storyboard)blockers.push('The campaign needs a shot-by-shot storyboard.');
 if(storyboard&&/\b(children|kids|parents|crowd|crowds|instructor|coach|friends|other families|other people|background people)\b/i.test(storyboard.body))blockers.push('The storyboard suggests people outside the approved mother, father and daughter. Revise it before production.');
 return blockers;
}
