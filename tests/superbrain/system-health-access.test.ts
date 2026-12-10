import {expect,it,vi,afterEach} from 'vitest';import {Problem} from '../../lib/superbrain/domain';
const m=vi.hoisted(()=>({auth:vi.fn(),founder:vi.fn(),read:vi.fn(),recover:vi.fn(),client:vi.fn(),command:vi.fn()}));
vi.mock('../../lib/superbrain/db',()=>({authenticate:m.auth,founder:m.founder,checked:vi.fn(),command:m.command}));
vi.mock('../../lib/superbrain/system-health',()=>({readSystemHealth:m.read,founderRecovery:m.recover}));
import {handle} from '../../lib/superbrain/api';afterEach(()=>vi.resetAllMocks());
const req=(method='GET',body?:unknown)=>new Request('https://fixture',{method,...(body?{body:JSON.stringify(body)}:{})});
it('anonymous and nonfounder requests cannot read health or invoke recovery',async()=>{
 m.auth.mockRejectedValueOnce(new Problem(401,'Sign in'));expect((await handle(req(),['founder','system-health'])).status).toBe(401);
 m.auth.mockResolvedValue({db:{},user:{id:'parent',user_metadata:{founder:true}}});m.founder.mockRejectedValue(new Problem(403,'Founder required'));
 expect((await handle(req('POST',{}),['founder','system-health'])).status).toBe(403);expect(m.read).not.toHaveBeenCalled();expect(m.recover).not.toHaveBeenCalled();expect(m.client).not.toHaveBeenCalled();
});
it('founder reads are private and recovery accepts no caller job/receipt selection',async()=>{
 m.auth.mockResolvedValue({db:{},user:{id:'founder'}});m.founder.mockResolvedValue(undefined);m.read.mockResolvedValue({state:'operating'});
 const r=await handle(req(),['founder','system-health']);expect(r.status).toBe(200);expect(r.headers.get('Cache-Control')).toBe('private, no-store');
 expect((await handle(req('POST',{id:'arbitrary'}),['founder','system-health'])).status).toBe(400);expect(m.recover).not.toHaveBeenCalled();
 m.client.mockReturnValue({service:true});m.recover.mockResolvedValue({checked:0,recovered:0,generation_attempted:false});
 expect((await handle(req('POST',{}),['founder','system-health'])).status).toBe(200);expect(m.command).toHaveBeenCalledWith({},'consume',{});expect(m.recover).toHaveBeenCalledWith('founder');
 m.recover.mockRejectedValue(new Error('secret connection details'));const bad=await handle(req('POST',{}),['founder','system-health']);expect(bad.status).toBe(503);expect(await bad.text()).not.toContain('secret');
});
