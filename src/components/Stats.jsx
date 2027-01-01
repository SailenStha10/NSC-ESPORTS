import { useMemo } from 'react';
import { careers } from '../lib/engine.js';
import Badge from './Badge.jsx';

const per = (x, n) => (x / n).toFixed(1);

const BOARDS = {
  lobby: [
    ['Most kills', (c) => c.kills, (c) => c.kills],
    ['Most Booyahs', (c) => c.booyah, (c) => c.booyah],
    ['Most points', (c) => c.pts, (c) => c.pts],
    ['Best single match, kills', (c) => c.bestKills, (c) => c.bestKills],
  ],
  efootball: [
    ['Most wins', (c) => c.w, (c) => c.w],
    ['Most goals', (c) => c.f, (c) => c.f],
    ['Tightest defence', (c) => -c.a / c.p, (c) => `${per(c.a, c.p)} conceded a match`, true],
    ['Biggest winning margin', (c) => c.margin, (c) => `by ${c.margin}`],
  ],
  mlbb: [
    ['Most series won', (c) => c.w, (c) => c.w],
    ['Most games won', (c) => c.f, (c) => c.f],
    ['Best win rate', (c) => c.w / c.p, (c) => `${Math.round((c.w / c.p) * 100)}%`],
    ['Best game difference', (c) => c.f - c.a, (c) => `+${c.f - c.a}`],
  ],
};

export default function Stats({ game, t, canEdit }) {
  const names = useMemo(() => new Map(t.teams.map((x) => [x.id, x.name])), [t.teams]);
  const all = useMemo(() => [...careers(t.stages).values()], [t.stages]);
  return (
    <>
      <h1>Leaderboards</h1>
      {!all.length
        ? <p className="empty">Nobody is on the board yet. {canEdit ? <><a href={`#/${game.id}/sheet`}>Enter a result</a> to get it started.</> : 'The leaders appear after the first result.'}</p>
        : (
          <>
            <p className="muted lead">Totals across every stage, including knockouts.</p>
            <div className="boards">
              {BOARDS[game.kind === 'lobby' ? 'lobby' : game.id].map(([title, value, show, zeroOk]) => {
                const top = all.filter((c) => zeroOk || value(c) > 0).sort((x, y) => value(y) - value(x) || x.p - y.p).slice(0, 10);
                return (
                  <section className="box" key={title}>
                    <h2>{title}</h2>
                    {top.length
                      ? <ol className="board">{top.map((c) => <li key={c.id}><a className="who" href={`#/${game.id}/team/${c.id}`}><Badge id={c.id} name={names.get(c.id)} />{names.get(c.id)}</a><b>{show(c)}</b></li>)}</ol>
                      : <p className="muted">None yet.</p>}
                  </section>
                );
              })}
            </div>
          </>
        )}
    </>
  );
}
