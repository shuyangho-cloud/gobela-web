import {expect,it} from 'vitest';
import {operationalFacts} from '../../lib/superbrain/operational-readiness';
const now=Date.parse('2026-12-01T00:00:00Z');
it('shows disconnected integrations without disclosing credentials or claiming a balance',()=>{
 const facts=operationalFacts({SUPERBRAIN_META_PAGE_TOKEN:'PRIVATE_TOKEN'},now);
 const output=JSON.stringify(facts);
 expect(output).not.toContain('PRIVATE_TOKEN');expect(output).toContain('Lifetime unverified');
 expect(output).toContain('not a live balance');expect(output).toContain('Server execution disabled');
 expect(output).toContain('S$50 ads, S$10 AI and S$10 held reserve');
});
it('distinguishes missing, expired, expiring and recorded future credential lifetimes',()=>{
 const read=(expiry?:string,token='secret')=>operationalFacts({SUPERBRAIN_META_PAGE_TOKEN:token,SUPERBRAIN_META_TOKEN_EXPIRES_AT:expiry},now).find(f=>f.id==='meta-credential')!.content;
 expect(read(undefined,'')).toContain('Missing');expect(read('invalid')).toContain('unverified');
 expect(read('2026-12-01T00:00:00Z')).toContain('Expired');expect(read('2026-12-01T12:00:00Z')).toContain('within 24 hours');
 expect(read('2026-12-03T00:00:00Z')).toContain('does not prove current permissions');
});
