import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authenticate } from '@/lib/superbrain/db';
import { Problem } from '@/lib/superbrain/domain';
import { handlePreviewEvidence } from '@/lib/whatif/preview';

vi.mock('@/lib/superbrain/db', () => ({ authenticate: vi.fn() }));
const user = 'da723808-b25b-40cf-bf35-6902207c70be';
const origin = 'https://gobela-preview.invalid';
const credential = 't'.repeat(43);
const fetcher = vi.fn();
const request = (body: unknown = {topic:'learning-skills',consent:true}, from = origin) =>
  new Request(origin+'/api/whatif/evidence',{method:'POST',headers:{
    Origin:from,Authorization:'Bearer synthetic-gobela-session','Content-Type':'application/json'
  },body:JSON.stringify(body)});

describe('GoBela WHAT IF preview',()=>{
  beforeEach(()=>{
    vi.stubEnv('VERCEL_ENV','preview');
    vi.stubEnv('GOBELA_WHATIF_PREVIEW','1');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://abcdefghijklmnopqrst.supabase.co');
    vi.stubEnv('GOBELA_WHATIF_PREVIEW_AUTH_ORIGIN','https://abcdefghijklmnopqrst.supabase.co');
    vi.stubEnv('GOBELA_WHATIF_PREVIEW_USERS',user);
    vi.stubEnv('WHATIF_PREVIEW_ORIGIN','https://whatif-staging.previewowner.chatgpt.site');
    vi.stubEnv('WHATIF_PREVIEW_EVIDENCE_TOKEN',credential);
    vi.mocked(authenticate).mockResolvedValue({ user:{id:user} } as never);
    vi.stubGlobal('fetch',fetcher);
  });
  afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.clearAllMocks();});
  it('refuses production, the production auth project, and foreign origins',async()=>{
    vi.stubEnv('VERCEL_ENV','production');
    expect((await handlePreviewEvidence(request())).status).toBe(404);
    vi.stubEnv('VERCEL_ENV','preview');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://mcyvyqieygpbtcheouzr.supabase.co');
    vi.stubEnv('GOBELA_WHATIF_PREVIEW_AUTH_ORIGIN','https://mcyvyqieygpbtcheouzr.supabase.co');
    expect((await handlePreviewEvidence(request())).status).toBe(404);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://abcdefghijklmnopqrst.supabase.co');
    expect((await handlePreviewEvidence(request())).status).toBe(404);
    vi.stubEnv('GOBELA_WHATIF_PREVIEW_AUTH_ORIGIN','https://abcdefghijklmnopqrst.supabase.co');
    expect((await handlePreviewEvidence(request(undefined,'https://foreign.invalid'))).status).toBe(403);
    expect(authenticate).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('requires real account verification, explicit permission, consent and a preset topic',async()=>{
    vi.mocked(authenticate).mockRejectedValueOnce(new Problem(401,'Sign in'));
    expect((await handlePreviewEvidence(request())).status).toBe(401);
    vi.mocked(authenticate).mockResolvedValueOnce({ user:{id:'other'} } as never);
    expect((await handlePreviewEvidence(request())).status).toBe(403);
    expect((await handlePreviewEvidence(request({topic:'learning-skills',consent:false}))).status).toBe(400);
    expect((await handlePreviewEvidence(request({topic:'private text',consent:true}))).status).toBe(400);
    expect((await handlePreviewEvidence(request({topic:'learning-skills',consent:true,profile:'sensitive'}))).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('sends only the selected code and projects evidence',async()=>{
    fetcher.mockResolvedValueOnce(Response.json({topic:'learning-skills',evidence:[{
      finding:'A reported study result.',review:'supported',limitations:'Study population only.',
      hidden:'unexpected field',sources:[{url:'https://example.org/study',stance:'supports'}]
    }]}));
    const response=await handlePreviewEvidence(request());
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(fetcher).toHaveBeenCalledWith(new URL('https://whatif-staging.previewowner.chatgpt.site/api/integrations/gobela/preview-evidence'),expect.objectContaining({
      redirect:'error',body:'{"topic":"learning-skills"}',
      headers:{'Content-Type':'application/json',Authorization:`Bearer ${credential}`}
    }));
    expect(await response.text()).not.toMatch(/unexpected field|synthetic-gobela-session/);
  });
  it('blocks live prototype origin, preserves throttle and rejects unsafe evidence',async()=>{
    vi.stubEnv('WHATIF_PREVIEW_ORIGIN','https://what-if-possibility-lab.shuyang12.chatgpt.site');
    expect((await handlePreviewEvidence(request())).status).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
    vi.stubEnv('WHATIF_PREVIEW_ORIGIN','https://whatif-staging.previewowner.chatgpt.site');
    fetcher.mockResolvedValueOnce(Response.json({}, {status:429}));
    expect((await handlePreviewEvidence(request())).status).toBe(429);
    fetcher.mockResolvedValueOnce(Response.json({topic:'learning-skills',evidence:[{
      finding:'x',review:'supported',limitations:'x',sources:[{url:'javascript:alert(1)',stance:'supports'}]
    }]}));
    expect((await handlePreviewEvidence(request())).status).toBe(503);
  });
});
