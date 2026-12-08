import {expect,it} from 'vitest';
import sharp from 'sharp';
import {normalizeContentImage,contentSources} from '../../lib/superbrain/content-review';
import {GET} from '../../app/api/superbrain/content/route';
import {POST as upload} from '../../app/api/superbrain/content/upload/route';
import {GET as media} from '../../app/api/superbrain/content/media/route';
import {POST as prepare} from '../../app/api/superbrain/content/prepare/route';
it('decodes and normalizes actual bytes, rejecting fake images and unsafe dimensions',async()=>{
 const jpg=await sharp({create:{width:640,height:800,channels:3,background:'#167970'}}).jpeg().toBuffer();
 const a=await normalizeContentImage(jpg);expect((await sharp(a.data).metadata()).format).toBe('png');expect(a.width).toBe(640);expect(a.sha256).toHaveLength(64);
 for(const invalid of [Buffer.from('file:///private/local/path.jpg'),Buffer.alloc(2097153),await sharp({create:{width:1,height:1,channels:3,background:'#fff'}}).png().toBuffer()])await expect(normalizeContentImage(invalid)).rejects.toThrow();
});
it('protects all static content and upload/media routes before data access',async()=>{for(const route of [GET,upload,media,prepare]){const r=await route(new Request('https://gobela.test/api/superbrain/content'));expect(r.status).toBe(401);expect(r.headers.get('cache-control')).toContain('no-store');}});
it('does not turn source links into verified facts or accept unsafe protocols',()=>{
 expect(contentSources([{label:'Internal concept',url:'https://gobela.sg',checked_at:null}])[0].checked_at).toBeNull();
 for(const url of ['javascript:alert(1)','file:///private/a','https://name:secret@example.com'])expect(()=>contentSources([{label:'Source',url,checked_at:null}])).toThrow();
});
