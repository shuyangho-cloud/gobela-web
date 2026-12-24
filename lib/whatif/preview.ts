import { authenticate } from '../superbrain/db';
import { Problem } from '../superbrain/domain';
import { previewEnabled } from './config';

export const previewTopics = [
  ['learning-skills', 'Learn a new skill'],
  ['career-paths', 'Explore career pathways'],
  ['goal-planning', 'Plan a goal'],
] as const;

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const tokenShape = /^[A-Za-z0-9_-]{43,128}$/;
const bridgePath = '/api/integrations/gobela/preview-evidence';

function reply(status: number, value: unknown) {
  return Response.json(value, { status, headers: {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
  } });
}

function bridgeConfig() {
  try {
    const origin = new URL(process.env.WHATIF_PREVIEW_ORIGIN ?? '');
    const token = process.env.WHATIF_PREVIEW_EVIDENCE_TOKEN ?? '';
    if (origin.protocol !== 'https:' || origin.port || origin.username || origin.password ||
        origin.pathname !== '/' || origin.search || origin.hash || !tokenShape.test(token) ||
        !/^(?:[a-z0-9-]+\.){1,3}chatgpt\.site$/.test(origin.hostname) ||
        origin.hostname === 'what-if-possibility-lab.shuyang12.chatgpt.site') return null;
    return { url: new URL(bridgePath, origin), token };
  } catch { return null; }
}

function publicLink(value: unknown) {
  try {
    if (typeof value !== 'string' || value.length > 1200) return null;
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

type Evidence = { finding: string; review: string; limitations: string; sources: { url: string; stance: string }[] };

function projectEvidence(value: unknown, topic: string): Evidence[] | null {
  if (!value || typeof value !== 'object' || !('topic' in value) || value.topic !== topic ||
      !('evidence' in value) || !Array.isArray(value.evidence) || value.evidence.length > 3) return null;
  const safe: Evidence[] = [];
  for (const row of value.evidence) {
    if (!row || typeof row.finding !== 'string' || row.finding.length > 800 ||
        typeof row.limitations !== 'string' || row.limitations.length > 800 ||
        !['supported', 'association'].includes(row.review) ||
        !Array.isArray(row.sources) || row.sources.length > 4) return null;
    const sources: Evidence['sources'] = [];
    for (const source of row.sources) {
      const url = publicLink(source?.url);
      if (!url || !['supports', 'contradicts'].includes(source.stance)) return null;
      sources.push({ url, stance: source.stance });
    }
    if (!sources.some(source => source.stance === 'supports')) return null;
    safe.push({ finding: row.finding, review: row.review, limitations: row.limitations, sources });
  }
  return safe;
}

export async function handlePreviewEvidence(request: Request) {
  if (!previewEnabled()) return reply(404, { error: 'Preview unavailable.' });
  if (request.headers.get('Origin') !== new URL(request.url).origin)
    return reply(403, { error: 'Same-origin request required.' });
  const allow = (process.env.GOBELA_WHATIF_PREVIEW_USERS ?? '').split(',').map(id => id.trim()).filter(Boolean);
  if (!allow.length || allow.length > 50 || allow.some(id => !uuid.test(id)))
    return reply(503, { error: 'Preview permissions unavailable.' });
  try {
    const { user } = await authenticate(request);
    if (!allow.includes(user.id)) return reply(403, { error: 'Preview access required.' });
  } catch (error) {
    return error instanceof Problem && error.status === 401
      ? reply(401, { error: 'Sign in to continue.' })
      : reply(503, { error: 'Sign-in verification unavailable.' });
  }
  let topic: string;
  try {
    const raw = await request.text();
    if (raw.length > 160) return reply(400, { error: 'Choose a preview topic.' });
    const body = JSON.parse(raw);
    if (!body || Object.keys(body).length !== 2 || body.consent !== true ||
        !previewTopics.some(([key]) => key === body.topic))
      return reply(400, { error: 'Choose a preview topic and consent to its lookup.' });
    topic = body.topic;
  } catch { return reply(400, { error: 'Choose a preview topic.' }); }
  const bridge = bridgeConfig();
  if (!bridge) return reply(503, { error: 'Research preview unavailable.' });
  try {
    const response = await fetch(bridge.url, {
      method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bridge.token}` },
      body: JSON.stringify({ topic }),
    });
    if (response.status === 429) return reply(429, { error: 'Preview request limit reached.' });
    if (!response.ok || !response.body) return reply(503, { error: 'Research preview unavailable.' });
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let raw = '', size = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > 12000) {
        await reader.cancel();
        return reply(503, { error: 'Research preview unavailable.' });
      }
      raw += decoder.decode(chunk.value, { stream: true });
    }
    const evidence = projectEvidence(JSON.parse(raw + decoder.decode()), topic);
    return evidence ? reply(200, { topic, evidence }) : reply(503, { error: 'Research preview unavailable.' });
  } catch { return reply(503, { error: 'Research preview unavailable.' }); }
}
