import { useRef, useState } from 'react';
import { GAMES, GAME_LIST } from '../games.js';
import { download, parseState } from '../store.js';
import { play, setSound, soundOn } from '../lib/sound.js';
import { ask } from './Dialog.jsx';
import { Icon, Scene } from './Art.jsx';

export function Trophies({ state, setState }) {
  const remove = async (i) => {
    if (await ask({ title: 'Remove this trophy?', body: 'It will be gone from the trophy room for good.', actions: [['yes', 'Remove trophy', 'danger']] })) {
      setState((s) => ({ ...s, trophies: s.trophies.filter((_, j) => j !== i) }));
    }
  };
  return (
    <main className="wrap page">
      <h1>Trophy room</h1>
      {!state.trophies.length && <p className="empty">The shelf is empty. Crown a champion, then press Finish season in that game to put the trophy here.</p>}
      <ul className="shelf">
        {state.trophies.map((x, i) => (
          <li key={i} className={x.game}>
            <span className="cup"><Icon name="trophy" /></span>
            <h2>{x.first}</h2>
            <p>{GAMES[x.game].name}, {new Date(x.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}</p>
            {x.second && <p className="muted">2nd: {x.second}{x.third && <>. 3rd: {x.third}</>}</p>}
            <p className="muted">{x.entries} {GAMES[x.game].entries}</p>
            <button className="link" onClick={() => remove(i)} aria-label={`Remove trophy of ${x.first}`}>Remove</button>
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
    ['Enter results', 'Press Play next match and type the scores. Tables and brackets update by themselves.'],
    ['Crown the champion', 'Finish the season to put the winner in the trophy room and start again.'],
  ];
  return (
    <main className="wrap page">
      <h1>How to play</h1>
      <ol className="steps">{steps.map(([a, b]) => <li key={a}><div><h2>{a}</h2><p>{b}</p></div></li>)}</ol>
      <h2>Rules for each game</h2>
      <div className="mini">{GAME_LIST.map((g) => <a key={g.id} className={`card ${g.id}`} href={`#/${g.id}/rules`}><Scene game={g.id} /><b>{g.name}</b></a>)}</div>
    </main>
  );
}

export function Settings({ state, setState }) {
  const file = useRef(null);
  const [msg, setMsg] = useState('');
  const [sound, setOn] = useState(soundOn);

  const restore = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const next = parseState(await f.text());
      if (await ask({ title: 'Restore this backup?', body: 'It replaces everything in this browser, including current entries and results.', actions: [['yes', 'Restore backup']] })) {
        setState(next);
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
        <section className="box">
          <h2>Backup</h2>
          <p>Everything is saved in this browser only. Keep a backup, or use one to move to another computer.</p>
          <div className="row">
            <button className="btn main" onClick={() => download('nsc-esports-backup.json', JSON.stringify(state), 'application/json')}>Download backup</button>
            <button className="btn" onClick={() => file.current.click()}>Restore backup</button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={restore} />
          </div>
          <p role="status">{msg}</p>
        </section>
      </div>
    </main>
  );
}
