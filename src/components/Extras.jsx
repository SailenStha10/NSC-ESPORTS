import { useRef, useState } from 'react';
import { GAMES, GAME_LIST } from '../games.js';
import { download, oldSave, parseState, retireOldSave, store } from '../store.js';
import { play, setSound, soundOn } from '../lib/sound.js';
import { ask } from './Dialog.jsx';
import { Hero, Icon } from './Art.jsx';

export function Trophies({ state, setState, user }) {
  const remove = async (date) => {
    if (await ask({ title: 'Remove this trophy?', body: 'It will be gone from the trophy room for good.', actions: [['yes', 'Remove trophy', 'danger']] })) {
      setState((s) => ({ ...s, trophies: s.trophies.filter((x) => x.date !== date) }));
    }
  };
  return (
    <main className="wrap page">
      <h1>Trophy room</h1>
      {!state.trophies.length && <p className="empty">{user ? 'The shelf is empty. Crown a champion, then press Finish season in that game to put the trophy here.' : 'The shelf is empty. Champions appear here when a season ends.'}</p>}
      <ul className="shelf">
        {state.trophies.map((x, i) => (
          <li key={i} className={x.game}>
            <span className="cup"><Icon name="trophy" /></span>
            <h2>{x.first}</h2>
            <p>{GAMES[x.game].name}, {new Date(x.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}</p>
            {x.second && <p className="muted">2nd: {x.second}{x.third && <>. 3rd: {x.third}</>}</p>}
            <p className="muted">{x.entries} {GAMES[x.game].entries}</p>
            {user && <button className="link" onClick={() => remove(x.date)} aria-label={`Remove trophy of ${x.first}`}>Remove</button>}
          </li>
        )).reverse()}
      </ul>
    </main>
  );
}

export function Help() {
  const steps = [
    ['Pick a game', 'Choose Free Fire, eFootball or Mobile Legends. Each runs its own tournament.'],
    ['Add everyone', 'Paste a full list of names, or add numbered places and rename them later.'],
    ['Make the draw', 'Set group size, points and format. You see the number of matches before you commit.'],
    ['Enter results', 'Press Play next match and type the scores. Tables and brackets update on every phone that has the page open.'],
    ['Crown the champion', 'Finish the season to put the winner in the trophy room and start again.'],
  ];
  return (
    <main className="wrap page">
      <h1>How it works</h1>
      <ol className="steps">{steps.map(([a, b]) => <li key={a}><div><h2>{a}</h2><p>{b}</p></div></li>)}</ol>
      <h2>Rules for each game</h2>
      <div className="mini">{GAME_LIST.map((g) => <a key={g.id} className={`card ${g.id}`} href={`#/${g.id}/rules`}><span className="card-in"><Hero game={g.id} /><b>{g.name}</b></span></a>)}</div>
    </main>
  );
}

function Account({ user }) {
  const [msg, setMsg] = useState('');
  const change = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (f.get('next') !== f.get('again')) return setMsg('The two new passwords are not the same.');
    const problem = await store.changePassword(f.get('current'), f.get('next'));
    setMsg(problem ?? 'Password changed. Every other device has been signed out.');
    if (!problem) form.reset();
  };
  const leave = async () => {
    if (store.pending()) return setMsg('Some changes are still being saved. Wait a moment, then sign out.');
    const problem = await store.logout();
    if (problem) setMsg(problem);
  };
  return (
    <section className="box">
      <h2>Account</h2>
      <div className="bar"><p>Signed in as <b>{user.username}</b></p><button className="btn" onClick={leave}>Sign out</button></div>
      <form className="stack" onSubmit={change}>
        <h3>Change password</h3>
        <input type="text" name="username" autoComplete="username" value={user.username} readOnly hidden />
        <label className="field"><span>Current password</span><input name="current" type="password" autoComplete="current-password" required /></label>
        <label className="field"><span>New password</span><input name="next" type="password" autoComplete="new-password" minLength="10" required /><small>At least 10 characters.</small></label>
        <label className="field"><span>New password again</span><input name="again" type="password" autoComplete="new-password" required /></label>
        <div><button className="btn main">Change password</button></div>
      </form>
      <p role="status">{msg}</p>
    </section>
  );
}

export function Settings({ state, setState, user }) {
  const file = useRef(null);
  const [msg, setMsg] = useState('');
  const [sound, setOn] = useState(soundOn);

  const [old, setOld] = useState(oldSave);

  const bringIn = async () => {
    if (await ask({ title: 'Bring in the old tournament?', body: 'It replaces everything on the server with what this browser saved before.', actions: [['yes', 'Bring it in']] })) {
      // The old version had no rule book of its own, so the current one stays.
      setState((s) => ({ ...old, rules: s.rules }));
      retireOldSave();
      setOld(null);
    }
  };

  const restore = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const text = await f.text();
      const next = parseState(text);
      const hasRules = Object.hasOwn(JSON.parse(text), 'rules');
      if (await ask({ title: 'Restore this backup?', body: 'It replaces everything on the server, including current entries and results.', actions: [['yes', 'Restore backup']] })) {
        // A backup from before rules could be edited leaves the current ones alone.
        setState((s) => (hasRules ? next : { ...next, rules: s.rules }));
        setMsg('Backup restored.');
      }
    } catch {
      setMsg('That file is not an NSC Esports backup. Nothing was changed.');
    }
  };

  return (
    <main className="wrap page">
      <h1>Settings</h1>
      <div className="two">
        <section className="box">
          <h2>Sound</h2>
          <label className="check">
            <input type="checkbox" checked={sound} onChange={(e) => { setSound(e.target.checked); setOn(e.target.checked); play('score'); }} />
            Play sounds for results, draws and champions
          </label>
        </section>
        {!user && (
          <section className="box">
            <h2>Organisers</h2>
            <p>Sign in to add entries, make draws and enter results.</p>
            <div><a className="btn main" href="#/login">Sign in</a></div>
          </section>
        )}
        {user && old && (
          <section className="box">
            <h2>Old tournament found</h2>
            <p>This browser has a tournament from before the server was added. Bring it in to carry on with it.</p>
            <div><button className="btn main" onClick={bringIn}>Bring it in</button></div>
          </section>
        )}
        {user && <Account user={user} />}
        {user && <section className="box">
          <h2>Backup</h2>
          <p>Everything is saved on the server. Download a copy before big changes, and at the end of each day.</p>
          <div className="row">
            <button className="btn main" onClick={() => download('nsc-esports-backup.json', JSON.stringify(state), 'application/json')}>Download backup</button>
            <button className="btn" onClick={() => file.current.click()}>Restore backup</button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={restore} />
          </div>
          <p role="status">{msg}</p>
        </section>}
      </div>
    </main>
  );
}
