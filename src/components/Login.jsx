import { useState } from 'react';
import { store } from '../store.js';
import college from '../assets/college.webp';
import { Beams, Hero } from './Art.jsx';

export default function Login({ from, isPrivate }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    const problem = await store.login(f.get('username'), f.get('password'));
    setBusy(false);
    if (problem) setError(problem);
    else if (window.location.hash !== from) window.location.hash = from;
  };

  return (
    <main className="login">
      <Beams />
      <Hero game="freefire" />
      <Hero game="mlbb" />
      <form className="box" onSubmit={submit}>
        <img src={college} width="190" height="74" alt="New Summit College" />
        <h1>Organiser sign in</h1>
        <p className="muted">For the people running the tournament.{!isPrivate && ' Scores and tables are open to everyone without an account.'}</p>
        <label className="field"><span>Username</span><input name="username" autoComplete="username" autoCapitalize="none" spellCheck="false" required autoFocus /></label>
        <label className="field"><span>Password</span><input name="password" type={show ? 'text' : 'password'} autoComplete="current-password" required /></label>
        <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show password</label>
        {error && <p className="problem" role="alert">{error}</p>}
        <button className="btn main" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
