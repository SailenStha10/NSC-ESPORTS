import { useMemo } from 'react';
import { careers, DNP, fixtures, lobbyLines, podium } from '../lib/engine.js';
import Badge from './Badge.jsx';

export default function Profile({ game, t, arg }) {
  const names = useMemo(() => new Map(t.teams.map((x) => [x.id, x.name])), [t.teams]);
  const c = useMemo(() => careers(t.stages).get(arg), [t.stages, arg]);
  const lobby = game.kind === 'lobby';
  const matches = useMemo(() => (lobby
    ? lobbyLines(t.stages).filter((x) => x.id === arg)
    : fixtures(t.stages).filter((x) => x.a === arg || x.b === arg)), [t.stages, arg, lobby]);
  if (!names.has(arg)) {
    return <><h1>Not found</h1><p className="empty">This {game.entry} is no longer on the list. <a href={`#/${game.id}/teams`}>See all {game.entries}</a></p></>;
  }
  const name = names.get(arg);
  const champion = t.stages.length > 0 && podium(t.stages.at(-1))?.first === arg;
  const tiles = lobby
    ? [['Matches', c?.p], ['Points', c?.pts], ['Kills', c?.kills], ['Booyahs', c?.booyah]]
    : [['Played', c?.p], ['Won', c?.w], ['Lost', c?.l], [game.diff[1], c && (c.f - c.a > 0 ? `+${c.f - c.a}` : c.f - c.a)]];

  return (
    <>
      <a href={`#/${game.id}/teams`}>All {game.entries}</a>
      <div className="player">
        <Badge id={arg} name={name} big />
        <div><h1>{name}</h1>{champion && <p>Current champion</p>}</div>
      </div>
      <dl className="tiles">{tiles.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ?? 0}</dd></div>)}</dl>
      <section className="box">
        <h2>Matches</h2>
        {!matches.length && <p>No matches yet. They appear here once the draw is made.</p>}
        <ul className="history">
          {matches.map((x) => {
            let title; let out; let tone = '';
            if (lobby) {
              title = x.label;
              out = !x.e ? 'To play' : x.e.place === DNP ? 'Did not play' : `Place ${x.e.place}, ${x.e.kills} ${x.e.kills === 1 ? 'kill' : 'kills'}, ${x.pts} pts`;
              if (x.e?.place === 1) tone = 'w';
            } else {
              const home = x.a === arg;
              const foe = home ? x.b : x.a;
              title = <>vs <a href={`#/${game.id}/team/${foe}`}>{names.get(foe)}</a></>;
              if (!x.r) out = 'To play';
              else {
                tone = x.r.winner == null ? 'd' : x.r.winner === arg ? 'w' : 'l';
                out = `${{ w: 'Won', d: 'Drew', l: 'Lost' }[tone]} ${home ? x.r.a : x.r.b} - ${home ? x.r.b : x.r.a}${x.r.a === x.r.b && tone !== 'd' ? ' on penalties' : ''}`;
              }
            }
            return <li key={x.key}><span><b>{title}</b><small>{t.stages[x.stage].name}{x.label !== t.stages[x.stage].name && !lobby ? `, ${x.label}` : ''}</small></span><b className={`outcome ${tone}`}>{out}</b></li>;
          })}
        </ul>
      </section>
    </>
  );
}
