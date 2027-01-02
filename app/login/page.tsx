'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset' | 'password'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const auth = authClient();
  useEffect(() => {
    if (!auth) return;
    const { data } = auth.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setMode('password');
    });
    return () => data.subscription.unsubscribe();
  }, [auth]);
  function choose(next: typeof mode) { setMode(next); setMessage(''); setPassword(''); }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!auth || busy) return;
    setBusy(true); setMessage('');
    try {
      if (mode === 'login') {
        const { error } = await auth.auth.signInWithPassword({ email: email.trim(), password });
        if (error) { setMessage('Could not sign in. Check your email, password and email confirmation.'); return; }
        window.location.assign('/');
      } else if (mode === 'signup') {
        const { data, error } = await auth.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: location.origin + '/login' } });
        if (error) {
          setMessage(error.status === 429
            ? 'Too many requests. Please wait before trying again.'
            : error.code === 'email_address_not_authorized' || error.code === 'unexpected_failure'
              ? 'Confirmation email could not be sent. Please try again later. Judge access remains available.'
              : 'Could not create the account. Please try again later or sign in if you already registered.');
          return;
        }
        if (data.session) window.location.assign('/');
        else { setPassword(''); setMessage('Check your inbox for a confirmation link, then return here to sign in.'); }
      } else if (mode === 'reset') {
        const { error } = await auth.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + '/login' });
        setMessage(error ? 'Could not request a reset. Please try again later.' : 'If this email has an account, a password reset link will arrive shortly.');
      } else {
        const { error } = await auth.auth.updateUser({ password });
        if (error) setMessage('Could not update the password. Request a new reset link and try again.');
        else { setPassword(''); setMode('login'); setMessage('Password updated. You can sign in with your new password.'); }
      }
    } catch { setMessage('Could not reach the account service. Please try again.'); }
    finally { setBusy(false); }
  }
  const title = mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : mode === 'password' ? 'Choose a new password' : 'Welcome back';
  return <main className="loginShell">
    <Link className="brand" href="/">BriefReady</Link>
    <section className="panel loginCard">
      <h1>{title}</h1>
      <p>Review client requests with clearer scope and fewer open questions.</p>
      {!auth ? <p className="notice" role="status">Account sign-in is not available yet. You can use all review tools immediately through judge access or return to the workspace.</p> : <>
        <form onSubmit={submit} className="loginForm">
          {mode !== 'password' && <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} disabled={busy} /></label>}
          {mode !== 'reset' && <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? 1 : 12} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} required disabled={busy} /></label>}
          {(mode === 'signup' || mode === 'password') && <small>Use at least 12 characters.</small>}
          <button className="primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : mode === 'password' ? 'Update password' : 'Sign in'}</button>
        </form>
        {message && <p role="status" aria-live="polite">{message}</p>}
        <div className="accessActions">
          <button className="link" disabled={busy} onClick={() => choose(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'Create an account' : 'Back to sign in'}</button>
          {mode === 'login' && <button className="link" disabled={busy} onClick={() => choose('reset')}>Forgot password?</button>}
        </div>
      </>}
      <hr />
      <Link className="judgeEntry" href="/?mode=judge">Continue as judge</Link>
      <p className="loginNote">Judge access opens the complete review workspace without an account. It does not grant administrative access. Drafts stay in this browser, including when signed in.</p>
      <Link href="/">Back to workspace</Link>
    </section>
  </main>;
}
