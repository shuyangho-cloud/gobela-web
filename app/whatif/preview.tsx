'use client';

import { type FormEvent, useState } from 'react';
import { browserClient } from '@/lib/superbrain/browser';

type Evidence = { finding: string; review: string; limitations: string; sources: { url: string; stance: string }[] };

export default function Preview({ topics }: { topics: readonly (readonly [string, string])[] }) {
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [evidence, setEvidence] = useState<Evidence[]>([]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      const result = await browserClient().auth.signInWithPassword({
        email: String(data.get('email') ?? ''), password: String(data.get('password') ?? ''),
      });
      if (!result.data.session || result.error) throw new Error();
      setSignedIn(true);
    } catch { setMessage('Could not sign in with that preview account.'); }
    finally { setBusy(false); }
  }

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    setEvidence([]);
    try {
      const { data: session } = await browserClient().auth.getSession();
      if (!session.session) {
        setSignedIn(false);
        setMessage('Sign in to continue.');
        return;
      }
      const response = await fetch('/api/whatif/evidence', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.session.access_token}` },
        body: JSON.stringify({ topic: data.get('topic'), consent: data.get('consent') === 'on' }),
      });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error ?? 'Research preview unavailable.'); return; }
      setEvidence(result.evidence);
      if (!result.evidence.length) setMessage('No reviewed findings are available for that topic yet.');
    } catch { setMessage('Research preview unavailable.'); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto w-full max-w-2xl px-6 py-16">
    <p className="font-semibold text-slate-600">GoBela preview</p>
    <h1 className="mt-2 text-4xl font-bold">WHAT IF</h1>
    <p className="mt-4 text-slate-700">Explore possibilities through reviewed research.</p>
    {!signedIn ? <form className="mt-8 grid gap-4" onSubmit={signIn}>
      <label className="grid gap-1">Preview email<input className="rounded border p-2" name="email" type="email" autoComplete="username" required /></label>
      <label className="grid gap-1">Password<input className="rounded border p-2" name="password" type="password" autoComplete="current-password" required /></label>
      <button className="rounded bg-slate-900 p-3 text-white" disabled={busy}>Sign in</button>
    </form> : <form className="mt-8 grid gap-4" onSubmit={lookup}>
      <label className="grid gap-1">Topic<select className="rounded border p-2" name="topic">{topics.map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></label>
      <label><input type="checkbox" name="consent" required /> Send this topic to the WHAT IF research preview.</label>
      <button className="rounded bg-slate-900 p-3 text-white" disabled={busy}>Find research</button>
    </form>}
    {message && <p role="status" className="mt-4">{message}</p>}
    <div aria-live="polite">
      {evidence.map((item, i) => <article key={i} className="mt-5 rounded border p-4">
        <p className="font-semibold">{item.finding}</p>
        <p className="mt-2 text-slate-700">{item.limitations}</p>
        <ul className="mt-3">{item.sources.map((source, j) => <li key={j}><a className="underline" href={source.url} target="_blank" rel="noopener noreferrer">{source.stance === 'supports' ? 'Supporting source' : 'Contradictory source'} {j + 1}</a></li>)}</ul>
      </article>)}
    </div>
  </main>;
}
