type Artifact={title:string;body:string};
/** Narrow review signal for depicted-family attendance wording, not semantic verification. */
export function captionImpliesAttendance(caption:string):boolean{
 return /\b(?:this|our|the depicted|the pictured)\s+(?:family|daughter|mother|father)\b[^.!?\n]{0,160}\b(?:attend(?:s|ed|ing)?|visit(?:s|ed|ing)?|join(?:s|ed|ing)?|experience(?:s|d|ing)?|navigat(?:es|ed|ing)|take(?:s)? part|taking part|took part|enjoy(?:s|ed|ing)?)\b/i.test(caption)
  || /\bwe\s+(?:visited|attended|joined|experienced|enjoyed|took part)\b/i.test(caption);
}
/** Conservative text checks, never a substitute for cast/frame/source approval. */
export function campaignReviewBlockers(artifacts:Artifact[]=[]):string[]{
 const caption=artifacts.find(a=>a.title==='Campaign caption');
 if(!caption)return [];
 const blockers:string[]=[];
 if(captionImpliesAttendance(caption.body))blockers.push('The caption implies family attendance without supporting evidence. Keep the scene illustrative and programme facts separate.');
 const storyboard=artifacts.find(a=>a.title==='Shot-by-shot storyboard');
 if(!/\bgobela\.sg\b/i.test(caption.body))blockers.push('The caption needs a GoBela discovery link.');
 if(!storyboard)blockers.push('The campaign needs a shot-by-shot storyboard.');
 if(storyboard&&/\b(children|kids|parents|crowd|crowds|instructor|coach|friends|other families|other people|background people)\b/i.test(storyboard.body))blockers.push('The storyboard suggests people outside the approved mother, father and daughter. Revise it before production.');
 return blockers;
}
