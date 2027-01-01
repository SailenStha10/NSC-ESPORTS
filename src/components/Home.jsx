import { GAME_LIST } from '../games.js';
import { EVENT, eventStatus } from '../event.js';
import { oldSave } from '../store.js';
import { careers, summarize } from '../lib/engine.js';
import college from '../assets/college.webp';
import { Beams, Hero, Icon } from './Art.jsx';

function status(game, t, canEdit) {
  const name = (id) => t.teams.find((x) => x.id === id)?.name;
  const count = `${t.teams.length.toLocaleString()} ${t.teams.length === 1 ? game.entry : game.entries}`;
  const view = canEdit ? 'Manage' : 'View';
  if (!t.teams.length) return { text: `No ${game.entries} registered yet`, action: canEdit ? `Add ${game.entries}` : 'View' };
  const stage = t.stages.at(-1);
  if (!stage) return { text: `${count} registered`, note: 'Waiting for the draw', action: view };
  const s = summarize(stage);
  if (s.champion) return { text: `${name(s.champion)} won the title`, note: count, action: 'See the podium', pct: 100, won: true };
  const rows = [...careers(t.stages).values()];
  rows.sort(game.kind === 'lobby' ? (x, y) => y.pts - x.pts : (x, y) => y.w - x.w || (y.f - y.a) - (x.f - x.a));
  return {
    text: rows.length ? `${name(rows[0].id)} leads` : `${stage.name} is ready to start`,
    note: `${stage.name}, ${s.done} of ${s.total} matches played`, action: view, pct: (s.done / s.total) * 100,
  };
}

export default function Home({ state, canEdit }) {
  const empty = GAME_LIST.every((g) => !state[g.id].teams.length);
  return (
    <main className="home">
      <section className="poster">
        <Beams />
        <Hero game="freefire" />
        <div className="title">
          <img src={college} width="236" height="92" alt={EVENT.college} />
          <h1><span className="esports">E Sports</span> <span className="competition">Competition</span></h1>
          <p className="motto">Play <i /> Compete <i /> Win</p>
          <p className="when"><b>{EVENT.dates}</b><span>{EVENT.datesAD}. {eventStatus()}</span></p>
        </div>
        <Hero game="mlbb" />
        <Hero game="efootball" />
      </section>

      <div className="wrap">
        {canEdit && empty && oldSave() && <p className="note">This browser still has a tournament from before the server was added. <a href="#/settings">Bring it in from Settings</a></p>}
        <h2 className="ribbon"><span>Games tournament</span></h2>
        <div className="cards">
          {GAME_LIST.map((g) => {
            const s = status(g, state[g.id], canEdit);
            return (
              <a key={g.id} className={`card ${g.id}`} href={`#/${g.id}/hub`}>
                <span className="card-in">
                  <Hero game={g.id} />
                  <span className="card-body">
                    <h3>{g.name}</h3>
                    <span className="card-text"><b>{s.won && <Icon name="trophy" />}{s.text}</b>{s.note && <small>{s.note}</small>}</span>
                    {s.pct != null && <span className="bar-track" aria-hidden="true"><i style={{ width: `${s.pct}%` }} /></span>}
                    <span className="go">{s.action}<Icon name="play" /></span>
                  </span>
                </span>
              </a>
            );
          })}
        </div>
      </div>

      <footer className="contact">
        <address className="wrap">
          <p>{EVENT.place}</p>
          <p>{EVENT.phones.map((p) => <a key={p} href={`tel:+977${p.replace(/\D/g, '').slice(1)}`}>{p}</a>)}</p>
          <p><a href={`https://${EVENT.site}`}>{EVENT.site}</a><a href={`mailto:${EVENT.email}`}>{EVENT.email}</a></p>
        </address>
      </footer>
    </main>
  );
}
