import {expect,it} from 'vitest';
import {publicationInput,latestPublications,type ContentPublication} from '../../lib/superbrain/content-publication';
const args={post_id:'11111111-1111-4111-8111-111111111111',version_id:'22222222-2222-4222-8222-222222222222',fingerprint:'a'.repeat(64),platform:'instagram',external_id:'18139876909745608',url:'https://instagram.com/p/Example_123/',published_caption:'Useful family idea.',note:'Checked both slides and caption.',observed_at:'2026-12-01T00:00:00Z',attested:true};
it('accepts only canonical platform permalinks without tokens/tracking or private destinations',()=>{
 expect(publicationInput(args).url).toBe('https://www.instagram.com/p/Example_123/');
 for(const url of ['https://instagram.com.evil.test/p/A/','https://user:secret@instagram.com/p/A/','https://www.instagram.com/p/A/?token=secret','http://www.instagram.com/p/A/','https://127.0.0.1/p/A/','https://www.instagram.com/p/A/#secret'])expect(()=>publicationInput({...args,url})).toThrow();
 expect(publicationInput({...args,platform:'facebook',url:'https://facebook.com/permalink.php?id=12345&story_fbid=pfbidABC'}).url).toBe('https://www.facebook.com/permalink.php?story_fbid=pfbidABC&id=12345');
 for(const url of ['https://facebook.com/permalink.php?id=12345&id=54321&story_fbid=A','https://facebook.com/permalink.php?id=12345&story_fbid=A&token=secret'])expect(()=>publicationInput({...args,platform:'facebook',url})).toThrow();
});
it('requires actual attestation, exact version identifiers, bounded content and past observation',()=>{
 for(const patch of [{attested:false},{external_id:'javascript:1'},{version_id:'bad'},{fingerprint:'b'},{observed_at:'2999-01-01'},{note:''},{published_caption:'x'.repeat(1501)}])expect(()=>publicationInput({...args,...patch})).toThrow();
 expect(publicationInput({...args,published_caption:''}).published_caption).toBe('');
});
it('shows latest evidence per platform post while retaining the full caller history',()=>{
 const base={...args,id:'a',recorded_at:'2026-12-01T00:00:00Z'} as ContentPublication;
 const rows=[base,{...base,id:'b',published_caption:'Corrected',recorded_at:'2026-12-02T00:00:00Z'},{...base,id:'c',platform:'facebook' as const}];
 expect(latestPublications(rows,args.version_id).map(x=>x.id)).toEqual(['b','c']);expect(rows).toHaveLength(3);
});
