import { GAME_LIST } from '../games.js';
import { summarize } from '../lib/engine.js';
import { Icon, Scene } from './Art.jsx';

function status(game, t) {
  if (!t.teams.length) return { text: 'New game', action: 'Start' };
  const count = `${t.teams.length.toLocaleString()} ${t.teams.length === 1 ? game.entry : game.entries}`;
  const stage = t.stages.at(-1);
  if (!stage) return { text: `${count}, ready to draw`, action: 'Continue' };
  const s = summarize(stage);
  if (s.champion) return { text: `Won by ${t.teams.find((x) => x.id === s.champion)?.name}`, action: 'See podium', pct: 100 };
  return { text: `${count}, ${stage.name}`, action: 'Continue', pct: (s.done / s.total) * 100 };
}

export default function Home({ state }) {
  return (
    <main className="menu wrap">
      <h1>Choose your game</h1>
      <div className="cards">
        {GAME_LIST.map((g) => {
          const s = status(g, state[g.id]);
          return (
            <a key={g.id} className={`card ${g.id}`} href={`#/${g.id}/hub`}>
              <Scene game={g.id} />
              <div className="card-body">
                <h2>{g.name}</h2>
                <p>{s.text}</p>
                <div className="bar-track" aria-hidden="true"><i style={{ width: `${s.pct ?? 0}%` }} /></div>
                <span className="btn main"><Icon name="play" />{s.action}</span>
              </div>
            </a>
          );
        })}
      </div>
      <nav className="menu-links" aria-label="More">
        <a className="btn" href="#/trophies"><Icon name="trophy" />Trophy room ({state.trophies.length})</a>
        <a className="btn" href="#/help"><Icon name="help" />How to play</a>
        <a className="btn" href="#/settings"><Icon name="settings" />Settings</a>
      </nav>
    </main>
  );
}
