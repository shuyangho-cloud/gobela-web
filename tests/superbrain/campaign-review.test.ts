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

it('flags depicted-family attendance claims while keeping public programme facts reviewable',()=>{
 const shots={title:'Shot-by-shot storyboard',body:'Mother, father and daughter share a ball in an empty neutral space.'};
 for(const body of ["Discover the joy as this family navigates the thrill of MiniSport's Explorers multi-sport program for ages 4–6. Learn more at gobela.sg.",'Our daughter attended a class. Discover gobela.sg.','We visited the provider last weekend. Discover gobela.sg.']){
  expect(campaignReviewBlockers([{title:'Campaign caption',body},shots]).join(' ')).toContain('attendance');
 }
 for(const body of ['MiniSport lists Explorers for ages 4–6. Discover family ideas at gobela.sg.','Discover activities to enjoy with your family at gobela.sg.','An illustrative family scene. Confirm programme details with the provider at gobela.sg.']){
  expect(campaignReviewBlockers([{title:'Campaign caption',body},shots])).toEqual([]);
 }
});
