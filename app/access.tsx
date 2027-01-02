'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { authClient } from '../lib/auth-client';

export default function Access() {
  const [judge, setJudge] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    try {
      if (new URLSearchParams(location.search).get('mode') === 'judge') sessionStorage.setItem('briefready:judge', 'yes');
      setJudge(sessionStorage.getItem('briefready:judge') === 'yes');
    } catch { setJudge(new URLSearchParams(location.search).get('mode') === 'judge'); }
    const auth = authClient();
    if (!auth) return;
    void auth.auth.getSession().then(({ data }) => setEmail(data.session?.user.email || ''));
    const { data } = auth.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email || ''));
    return () => data.subscription.unsubscribe();
  }, []);

  function toggleJudge() {
    const next = !judge;
    try { next ? sessionStorage.setItem('briefready:judge', 'yes') : sessionStorage.removeItem('briefready:judge'); } catch { /* Available for this page even if storage is blocked. */ }
    const url = new URL(location.href);
    if (next) url.searchParams.set('mode', 'judge'); else url.searchParams.delete('mode');
    history.replaceState(null, '', url);
    setJudge(next);
  }
  async function signOut() {
    setError('');
    const result = await authClient()?.auth.signOut();
    if (result?.error) setError('Could not sign out. Please try again.');
    else setEmail('');
  }
  return <section className="accessBar" aria-label="Workspace access">
    <div>
      <strong>{judge ? 'Judge workspace' : email ? 'Signed in' : 'Your review workspace'}</strong>
      <p>{judge ? 'Full review tools, no account needed. Drafts stay in this browser.' : email ? `${email} · Drafts stay in this browser.` : 'Start reviewing immediately, or sign in to your account.'}</p>
      {error && <p role="alert">{error}</p>}
    </div>
    <div className="accessActions">
      {email ? <button className="link" onClick={signOut}>Sign out</button> : <Link href="/login">Sign in</Link>}
      <button className="primary" onClick={toggleJudge}>{judge ? 'Exit judge mode' : 'Continue as judge'}</button>
    </div>
  </section>;
}
