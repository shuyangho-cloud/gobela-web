import {expect,it} from 'vitest';
import {campaignReviewBlockers} from '../../lib/superbrain/campaign-review';
it('blocks historical extra-cast drafts without changing or hiding their evidence',()=>{
 const artifacts=[{title:'Campaign caption',body:'Discover activities at gobela.sg.'},{title:'Shot-by-shot storyboard',body:'Other children play and parents watch.'}];
 expect(campaignReviewBlockers(artifacts).join(' ')).toContain('outside the approved');
 expect(artifacts[1].body).toContain('children');
 expect(campaignReviewBlockers([{...artifacts[0],body:'Generic family joy.'},artifacts[1]])).toHaveLength(2);
});
it('keeps approved-family text reviewable without claiming it is approved',()=>{
 expect(campaignReviewBlockers([{title:'Campaign caption',body:'Discover gobela.sg.'},{title:'Shot-by-shot storyboard',body:'Mother closes a notebook. Father packs a backpack. Daughter catches a ball.'}])).toEqual([]);
 expect(campaignReviewBlockers([{title:'AI-prepared internal work',body:'Review the payment receipts.'}])).toEqual([]);
});
