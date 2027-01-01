import { useMemo } from 'react';
import { careers, podium, summarize, upNext } from '../lib/engine.js';
import { ask } from './Dialog.jsx';
import { Beams, Hero, Icon } from './Art.jsx';
import Podium from './Podium.jsx';
import Badge from './Badge.jsx';
import Progress from './Progress.jsx';

export default function Hub({ game, t, finish, canEdit }) {
  const names = useMemo(() => new Map(t.teams.map((x) => [x.id, x.name])), [t.teams]);
  const sums = useMemo(() => t.stages.map(summarize), [t.stages]);
  const next = useMemo(() => upNext(t.stages, names, 5), [t.stages, names]);
  const best = useMemo(() => {
    const rows = [...careers(t.stages).values()];
    return rows.sort(game.kind === 'lobby' ? (x, y) => y.pts - x.pts : (x, y) => y.w - x.w || (y.f - y.a) - (x.f - x.a)).slice(0, 5);
  }, [t.stages, game.kind]);

  const last = sums.at(-1);
  const stage = t.stages.at(-1);
  const win = last?.champion ? podium(stage) : null;
  const entry = (id) => (id ? { id, name: names.get(id) } : null);
  const complete = last && last.done === last.total;

  // The level path: what is behind you, where you are, what is still locked.
  const levels = [
    { name: `Add ${game.entries}`, note: `${t.teams.length.toLocaleString()} added`, to: 'teams', done: t.teams.length > 1 },
    ...t.stages.map((s, i) => ({ name: s.name, note: `${sums[i].done}/${sums[i].total}`, to: 'sheet', done: sums[i].done === sums[i].total })),
  ];
  if (!stage) levels.push({ name: 'Make the draw', to: 'sheet' });
  else if (!last.final) levels.push({ name: 'Next stage', to: 'sheet' });
  levels.push({ name: 'Champion', note: win && names.get(win.first), to: 'hub', done: !!win, crown: true });
  const now = levels.findIndex((l) => !l.done);

  let cta;
  if (t.teams.length < 2) cta = ['teams', `Add ${game.entries}`];
  else if (!stage) cta = ['sheet', 'Make the draw'];
  else if (!complete) cta = [`sheet/${next[0]?.at ?? ''}`, 'Play next match'];
  else if (!last.final) cta = ['sheet', 'Draw next stage'];

  if (!canEdit) cta = stage && !win ? [`sheet/${next[0]?.at ?? ''}`, 'See the matches'] : null;

  const totals = useMemo(() => [...careers(t.stages).values()].reduce((a, x) => ({ kills: a.kills + x.kills, f: a.f + x.f }), { kills: 0, f: 0 }), [t.stages]);
  const played = sums.reduce((a, s) => a + s.done, 0);
  const facts = [
    [game.entries[0].toUpperCase() + game.entries.slice(1), t.teams.length],
    ['Matches played', played],
    ['Left in this stage', last ? last.total - last.done : 0],
    game.kind === 'lobby' ? ['Kills', totals.kills] : [game.scoreFor[1].replace(' for', ' scored').replace(' won', ' played'), totals.f],
  ];

  const end = async () => {
    const choice = await ask({
      title: 'Finish this season?',
      body: `${names.get(win.first)} goes into the trophy room, and the draws and results are cleared for a new season. Download a backup in Settings first if you want to keep every score.`,
      actions: [['clear', `New ${game.entries}`, ''], ['keep', `Keep these ${game.entries}`]],
    });
    if (choice) finish({ first: names.get(win.first), second: names.get(win.second) ?? null, third: names.get(win.third) ?? null, entries: t.stages[0].groups?.flat().length ?? t.stages[0].slots.filter(Boolean).length }, choice === 'keep');
  };

  return (
    <>
      <section className="banner">
        <Beams />
        <Hero game={game.id} />
        <div>
          <h1>{game.name}</h1>
          <p>{win ? <>Champion: <b>{names.get(win.first)}</b></> : stage ? `${stage.name} in progress` : game.blurb}</p>
          {cta && <a className="btn main huge" href={`#/${game.id}/${cta[0]}`}><Icon name="play" />{cta[1]}</a>}
          {win && canEdit && <button className="btn main huge" onClick={end}><Icon name="trophy" />Finish season</button>}
        </div>
      </section>

      <dl className="tiles">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.toLocaleString()}</dd></div>)}</dl>

      <ol className="path" aria-label="Tournament progress">
        {levels.map((l, i) => {
          const state = l.done ? 'done' : i === now ? 'now' : 'locked';
          const body = (
            <>
              <span className="node"><Icon name={l.crown ? 'trophy' : l.done ? 'check' : i === now ? 'play' : 'lock'} /></span>
              <b>{l.name}</b>
              <small>{l.note ?? (state === 'locked' ? 'Locked' : 'Up now')}</small>
            </>
          );
          return <li key={i} className={state}>{state === 'locked' ? <div>{body}</div> : <a href={`#/${game.id}/${l.to}`}>{body}</a>}</li>;
        })}
      </ol>

      {win && <Podium first={entry(win.first)} second={entry(win.second)} third={entry(win.third)} />}

      {stage && (
        <div className="two">
          {!win && (
            <section className="box">
              <h2>Up next</h2>
              <Progress done={last.done} total={last.total} />
              {next.length
                ? <ul className="quests">{next.map((x) => <li key={x.at + x.title}><a href={`#/${game.id}/sheet/${x.at}`}><span><b>{x.title}</b><small>{x.label}</small></span><Icon name="play" /></a></li>)}</ul>
                : <p>{stage.name} is complete. {canEdit ? 'Draw the next stage to carry on.' : 'The next stage will be drawn soon.'}</p>}
            </section>
          )}
          <section className="box">
            <h2>Leaders</h2>
            {best.length
              ? <ol className="board">{best.map((x) => <li key={x.id}><a className="who" href={`#/${game.id}/team/${x.id}`}><Badge id={x.id} name={names.get(x.id)} />{names.get(x.id)}</a><b>{game.kind === 'lobby' ? `${x.pts} pts` : `${x.w} ${x.w === 1 ? 'win' : 'wins'}`}</b></li>)}</ol>
              : <p>{canEdit ? 'Enter the first result to see who is ahead.' : 'The leaders appear after the first result.'}</p>}
            {best.length > 0 && <a href={`#/${game.id}/stats`}>All leaderboards</a>}
          </section>
        </div>
      )}
    </>
  );
}
