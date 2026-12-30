import { useState } from 'react';
import { FF_PLACEMENT } from '../games.js';
import { buildSlots, matchCount, shuffle, splitGroups } from '../lib/engine.js';

const MAX_MATCHES = 50000;
const int = (v) => (/^\d+$/.test(String(v).trim()) ? Number(v) : NaN);
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

function Field({ label, hint, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {props.options
        ? <select value={props.value} onChange={(e) => props.set(e.target.value)}>{props.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        : <input type={props.text ? 'text' : 'number'} min="0" value={props.value} onChange={(e) => props.set(e.target.value)} />}
      {hint && <small>{hint}</small>}
    </label>
  );
}

/**
 * Turns form values into { error } or { plan, build }.
 * `entrants` is an ordered list of { id, g? }; g is the group they qualified from.
 */
function makePlan(game, f, entrants, stageNo) {
  const n = entrants.length;
  const ids = entrants.map((x) => x.id);
  const next = stageNo > 1;
  const order = () => (f.order === 'random' ? shuffle(ids) : ids);
  if (n < 2) return { error: `Add at least two ${game.entries} first.` };

  if (game.kind === 'lobby') {
    const [size, matches, qualify, kill] = [f.size, f.matches, f.qualify, f.kill].map(int);
    const placement = f.placement.split(/[\s,]+/).filter(Boolean).map(int);
    if (!(size >= 2 && size <= 50)) return { error: `${cap(game.entries)} per lobby must be from 2 to 50.` };
    if (!(matches >= 1 && matches <= 50)) return { error: 'Matches per lobby must be from 1 to 50.' };
    if (!placement.length || placement.some(Number.isNaN)) return { error: 'Placement points must be whole numbers separated by commas.' };
    if (Number.isNaN(kill)) return { error: 'Points per kill must be a whole number.' };
    const lobbies = Math.ceil(n / size);
    const smallest = Math.floor(n / lobbies);
    if (lobbies > 1 && !(qualify >= 1 && qualify < smallest)) {
      return { error: `The smallest lobby will have ${smallest}, so the number going through must be from 1 to ${smallest - 1}.` };
    }
    return {
      plan: [
        `${plural(n, game.entry, game.entries)} in ${plural(lobbies, 'lobby', 'lobbies')}`,
        `${plural(lobbies * matches, 'match', 'matches')} to play`,
        lobbies > 1 ? `${lobbies * qualify} go through to the next stage` : 'Winner of this lobby is champion',
      ],
      build: () => ({
        kind: 'lobby', name: lobbies === 1 ? 'Grand final' : next ? `Stage ${stageNo}` : 'Lobby stage',
        groups: splitGroups(order(), size), size, matches,
        qualify: qualify >= 1 ? qualify : 1, placement, killPoints: kill, results: {},
      }),
    };
  }

  const format = next ? 'knockout' : f.format;
  if (format === 'knockout') {
    const size = buildSlots(ids).length;
    const byes = size - n;
    return {
      plan: [
        `${plural(n, game.entry, game.entries)} in a bracket of ${size}`,
        `${plural(n - 1 + (f.third === 'yes' && n >= 4 ? 1 : 0), 'match', 'matches')} to play`,
        byes ? `${plural(byes, 'bye')} in the first round` : 'No byes needed',
      ],
      build: () => {
        const from = new Map(entrants.map((x) => [x.id, x.g]));
        return {
          kind: 'knockout', name: 'Knockout',
          slots: next ? buildSlots(ids, (id) => from.get(id)) : buildSlots(order()),
          third: f.third === 'yes', bestOf: int(f.koBest), finalBestOf: int(f.finalBest), results: {},
        };
      },
    };
  }

  const [size, qualify, win, draw, loss] = [f.size, f.qualify, f.win, f.draw, f.loss].map(int);
  const legs = int(f.legs);
  const league = format === 'league';
  if (!league && !(size >= 2)) return { error: `${cap(game.entries)} per group must be 2 or more.` };
  if ([win, draw, loss].some(Number.isNaN)) return { error: 'Points must be whole numbers.' };
  const k = league ? 1 : Math.ceil(n / size);
  const small = Math.floor(n / k);
  const big = n % k;
  const total = big * matchCount(small + 1, legs) + (k - big) * matchCount(small, legs);
  if (total > MAX_MATCHES) return { error: `That would need ${total.toLocaleString()} matches. Use smaller groups or a knockout.` };
  if (!league && !(qualify >= 1 && qualify <= small)) return { error: `The smallest group will have ${small}, so the number going through must be from 1 to ${small}.` };
  if (!league && k * qualify < 2) return { error: 'At least two must go through to the knockout.' };
  return {
    plan: [
      league ? `${plural(n, game.entry, game.entries)} in one league` : `${plural(n, game.entry, game.entries)} in ${plural(k, 'group')}`,
      `${plural(total, 'match', 'matches')} to play`,
      league ? 'Top of the table is champion' : `${k * qualify} go through to the knockout`,
    ],
    build: () => ({
      kind: 'league', name: league ? 'League' : 'Group stage', final: league,
      groups: league ? [order()] : splitGroups(order(), size), size: league ? n : size,
      legs, qualify: league ? 1 : qualify, bestOf: int(f.best), points: { win, draw, loss }, results: {},
    }),
  };
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);

export default function Setup({ game, entrants, stageNo = 1, previous, onCreate }) {
  const lobby = game.kind === 'lobby';
  const next = stageNo > 1;
  const [f, setF] = useState(() => ({
    format: 'groups', order: 'random', legs: '1', third: 'yes',
    size: String(lobby ? previous?.size ?? 12 : 4),
    matches: String(previous?.matches ?? 3),
    qualify: String(lobby ? previous?.qualify ?? 6 : 2),
    placement: (previous?.placement ?? FF_PLACEMENT).join(', '),
    kill: String(previous?.killPoints ?? 1),
    best: '3', koBest: '3', finalBest: '5',
    win: String(game.points?.win), draw: String(game.points?.draw), loss: String(game.points?.loss),
  }));
  const on = (key) => ({ value: f[key], set: (v) => setF((x) => ({ ...x, [key]: v })) });
  const { error, plan, build } = makePlan(game, f, entrants, stageNo);
  const format = next ? 'knockout' : f.format;
  const bo = (list) => list.map((x) => [String(x), x === 1 ? 'Single game' : `Best of ${x}`]);

  return (
    <form className="setup no-print" onSubmit={(e) => { e.preventDefault(); if (build) onCreate(build()); }}>
      <div className="fields">
        {!lobby && !next && (
          <Field label="Format" {...on('format')} options={[['groups', 'Groups, then knockout'], ['knockout', 'Straight knockout'], ['league', 'One league, everyone meets']]} />
        )}
        {(lobby || format === 'groups') && <Field label={`${cap(game.entries)} per ${lobby ? 'lobby' : 'group'}`} {...on('size')} />}
        {lobby && <Field label="Matches per lobby" {...on('matches')} />}
        {(lobby || format === 'groups') && <Field label={`Going through from each ${lobby ? 'lobby' : 'group'}`} {...on('qualify')} />}
        {!lobby && format !== 'knockout' && (
          <>
            <Field label="Meetings per pair" {...on('legs')} options={[['1', 'Once'], ['2', 'Twice']]} />
            {game.series && <Field label="Series length" {...on('best')} options={bo([1, 2, 3, 5])} hint="Best of 2 can end in a draw." />}
            <Field label="Points for a win" {...on('win')} />
            {(!game.series || f.best === '2') && <Field label="Points for a draw" {...on('draw')} />}
            <Field label="Points for a loss" {...on('loss')} />
          </>
        )}
        {!lobby && format === 'knockout' && (
          <>
            {game.series && <Field label="Series length" {...on('koBest')} options={bo([1, 3, 5, 7])} />}
            {game.series && <Field label="Final series length" {...on('finalBest')} options={bo([1, 3, 5, 7])} />}
            <Field label="Third-place match" {...on('third')} options={[['yes', 'Yes'], ['no', 'No']]} />
          </>
        )}
        {lobby && <Field label="Points per kill" {...on('kill')} />}
        {lobby && <Field text label="Placement points, 1st place first" {...on('placement')} />}
        {(!next || lobby) && (
          <Field
            label="Draw order" {...on('order')}
            options={[['random', 'Random draw'], ['listed', next ? 'By finishing position' : 'Order on the list']]}
            hint={f.order === 'listed' && format === 'knockout' && !lobby ? 'First on the list is the top seed.' : undefined}
          />
        )}
      </div>
      {error
        ? <p className="problem" role="status">{error}</p>
        : <ul className="plan" role="status">{plan.map((x) => <li key={x}>{x}</li>)}</ul>}
      <button className="btn main" disabled={!build}>{next ? 'Draw next stage' : 'Make the draw'}</button>
    </form>
  );
}

