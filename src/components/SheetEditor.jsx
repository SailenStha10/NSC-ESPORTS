import { useMemo, useState } from 'react';
import { groupName, leagueMatches, lostResults, nameKey, rebracket, rematch, reschedule } from '../lib/engine.js';
import { MAX_MAP, MAX_MATCHES, MAX_STAGE_NAME } from '../lib/schema.js';
import { MAPS, mapFor } from '../games.js';
import { ask } from './Dialog.jsx';

const PAGE = 48;

/** Everything about a stage except its results, which may keep changing while the editor is open. */
const shape = ({ results, ...rest }) => JSON.stringify(rest);

// What is being edited for each kind of stage, and how it is put back.
const KINDS = {
  knockout: {
    read: (s) => s.slots,
    apply: rebracket,
    hint: 'Press a name, then press another to swap the two. Press a bye to move someone into it.',
  },
  league: {
    read: (s) => s.moves ?? {},
    apply: reschedule,
    hint: 'Move a match to another round, or swap its sides. Scores stay with their match.',
  },
  lobby: {
    read: (s) => Array.from({ length: s.matches }, (_, i) => ({ from: i, map: mapFor(s, i) })),
    apply: (s, rows) => rematch(s, rows.map((r) => ({ ...r, map: r.map.trim() }))),
    hint: 'Choose the map for each match, and add or remove matches. This applies to every lobby.',
  },
};

/** Change the matches themselves. Nothing is saved until Save is pressed. */
export default function SheetEditor({ game, t, index, names, update, onClose }) {
  const stage = t.stages[index];
  const { read, apply, hint } = KINDS[stage.kind];
  const now = useMemo(() => shape(stage), [stage]);
  const [base, setBase] = useState(now);
  const [title, setTitle] = useState(stage.name);
  const [draft, setDraft] = useState(() => read(stage));
  const [start, setStart] = useState(draft);

  const moved = JSON.stringify(draft) !== JSON.stringify(start);
  const outdated = now !== base;
  const problems = [];
  if (!title.trim()) problems.push('Give this stage a name.');
  if (stage.kind === 'knockout') {
    const empty = draft.flatMap((id, i) => (i % 2 === 0 && !id && !draft[i + 1] ? [i / 2 + 1] : []));
    if (empty.length) problems.push(`Match ${empty.slice(0, 5).join(', ')}${empty.length > 5 ? '…' : ''} has nobody in it. Move someone there.`);
    if (draft.filter(Boolean).length < 2) problems.push(`Keep at least two ${game.entries} in the draw.`);
  }
  if (stage.kind === 'lobby' && draft.some((r) => !r.map.trim())) problems.push('Every match needs a map.');

  const lost = useMemo(() => {
    if (!moved || outdated) return 0;
    // Compare with a cleaned copy, so leftovers that no longer count are not reported as lost.
    const before = stage.kind === 'knockout' ? rebracket(stage, stage.slots) : stage;
    return lostResults(before, apply(stage, draft));
  }, [stage, draft, moved, outdated, apply]);

  const save = async () => {
    if (lost && !await ask({
      title: 'Save and remove results?',
      body: `${lost} entered ${lost === 1 ? 'result no longer fits' : 'results no longer fit'} the new tie sheet and will be deleted. This cannot be undone.`,
      actions: [['yes', 'Save and remove them', 'danger']],
    })) return;
    update((s) => {
      const current = s.stages[index];
      // If another organiser changed this stage first, theirs stands.
      if (s.stages.length !== index + 1 || shape(current) !== base) return s;
      if (stage.kind === 'knockout') {
        const have = new Set(s.teams.map((x) => x.id));
        if (draft.some((id) => id && !have.has(id))) return s;
      }
      const next = moved ? apply(current, draft) : current;
      return { ...s, stages: [...s.stages.slice(0, -1), { ...next, name: title.trim() }] };
    });
    onClose();
  };

  const reload = () => {
    const fresh = read(stage);
    setBase(now);
    setTitle(stage.name);
    setDraft(fresh);
    setStart(fresh);
  };

  const Body = { knockout: Bracket, league: Schedule, lobby: MatchList }[stage.kind];
  return (
    <section className="sheet-editor no-print" aria-label="Edit tie sheet">
      <div className="editor-bar">
        <p>{hint}</p>
        <div className="row">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn main" disabled={outdated || problems.length > 0 || (!moved && title.trim() === stage.name)} onClick={save}>Save changes</button>
        </div>
      </div>
      <div role="status">
        {outdated && <p className="problem">Another device changed this tie sheet while you were editing. <button className="btn" onClick={reload}>Load the latest</button></p>}
        {problems.map((x) => <p className="problem" key={x}>{x}</p>)}
        {lost > 0 && <p className="note">{lost} entered {lost === 1 ? 'result' : 'results'} will be removed by this change.</p>}
      </div>
      <div className="filters">
        <label>Stage name{' '}<input value={title} maxLength={MAX_STAGE_NAME} onChange={(e) => setTitle(e.target.value)} /></label>
      </div>
      {!outdated && <Body game={game} t={t} index={index} stage={stage} names={names} draft={draft} setDraft={setDraft} />}
    </section>
  );
}

function Bracket({ game, t, index, names, draft, setDraft }) {
  // A position in the bracket, or the id of someone who is not in it.
  const [held, setHeld] = useState(null);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const q = nameKey(query);
  const hit = (id) => !!q && !!id && nameKey(names.get(id) ?? '').includes(q);

  const placed = new Set(draft);
  // Later stages can only take entries that were in the first draw.
  const first = index > 0 ? new Set(t.stages[0].groups?.flat() ?? t.stages[0].slots) : null;
  const spare = t.teams.filter((x) => !placed.has(x.id) && (!first || first.has(x.id))).map((x) => x.id);
  const heldId = typeof held === 'number' ? draft[held] : held;

  const press = (to) => {
    if (held === null || held === to) return setHeld(held === to ? null : to);
    // Two names outside the bracket: just pick the other one.
    if (typeof held === 'string' && typeof to === 'string') return setHeld(to);
    const next = [...draft];
    if (typeof held === 'number' && typeof to === 'number') [next[held], next[to]] = [next[to], next[held]];
    else if (typeof held === 'number') next[held] = to;
    else next[to] = held;
    setDraft(next);
    setHeld(null);
  };
  const button = (at, id) => (
    <button key={at} type="button" className={`pick ${hit(id) ? 'hit' : ''}`} aria-pressed={held === at} onClick={() => press(at)}>
      {id ? names.get(id) : <i>Bye</i>}
    </button>
  );

  const pairs = [];
  for (let i = 0; i < draft.length; i += 2) if (!q || hit(draft[i]) || hit(draft[i + 1])) pairs.push(i);
  const spareShown = spare.filter((id) => !q || hit(id));

  return (
    <>
      <div className="filters">
        <input type="search" placeholder={`Find a ${game.entry}`} aria-label={`Find a ${game.entry}`} value={query} onChange={(e) => setQuery(e.target.value)} />
        <span role="status">{held !== null && <>Selected: <b>{heldId ? names.get(heldId) : 'Bye'}</b></>}</span>
        {typeof held === 'number' && heldId && (
          <button className="btn" onClick={() => { setDraft(draft.map((id, i) => (i === held ? null : id))); setHeld(null); }}>Take out of the draw</button>
        )}
      </div>
      <div className="pairs">
        {pairs.slice(0, limit).map((i) => (
          <div className="match" key={i}>
            <small>First round, match {i / 2 + 1}</small>
            {button(i, draft[i])}
            {button(i + 1, draft[i + 1])}
          </div>
        ))}
      </div>
      {pairs.length > limit && <p><button className="btn" onClick={() => setLimit(limit + PAGE)}>Show more ({pairs.length - limit} left)</button></p>}
      {spareShown.length > 0 && (
        <>
          <h3>Not in the draw</h3>
          <div className="pairs">{spareShown.slice(0, 50).map((id) => <div className="match" key={id}>{button(id, id)}</div>)}</div>
          {spareShown.length > 50 && <p className="muted">Showing 50. Search to find the others.</p>}
        </>
      )}
      <p className="muted">Later rounds fill in from the results. To change a name, use the <a href={`#/${game.id}/teams`}>{game.entries} list</a>.</p>
    </>
  );
}

function Schedule({ game, stage, names, draft, setDraft }) {
  const many = stage.groups.length > 1;
  const [group, setGroup] = useState(0);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const q = nameKey(query);
  const all = useMemo(() => leagueMatches(stage.groups, stage.legs, draft), [stage.groups, stage.legs, draft]);
  const mine = all.filter((m) => m.g === group);
  const rounds = Math.max(0, ...mine.map((m) => m.round + 1));
  const change = (m, patch) => setDraft((d) => ({ ...d, [m.key]: { round: m.round, home: m.a, ...patch } }));

  // Somebody with two matches in one round. Allowed, since the matches can be played one after the other.
  const seen = new Set();
  const twice = new Set();
  for (const m of mine) for (const id of [m.a, m.b]) {
    const k = `${m.round}|${id}`;
    if (seen.has(k)) twice.add(k);
    seen.add(k);
  }
  const clashes = [...twice].map((k) => k.split('|')).map(([r, id]) => `${names.get(id)} in round ${Number(r) + 1}`);

  const shown = mine.filter((m) => !q || [m.a, m.b].some((id) => nameKey(names.get(id)).includes(q)));
  const blocks = [];
  for (const m of shown.slice(0, limit)) {
    if (blocks.at(-1)?.round !== m.round) blocks.push({ round: m.round, items: [] });
    blocks.at(-1).items.push(m);
  }

  return (
    <>
      <div className="filters">
        {many && (
          <label>Group{' '}
            <select value={group} onChange={(e) => { setGroup(Number(e.target.value)); setLimit(PAGE); }}>
              {stage.groups.map((_, i) => <option key={i} value={i}>Group {groupName(i)}</option>)}
            </select>
          </label>
        )}
        <input type="search" placeholder={`Find a ${game.entry}`} aria-label={`Find a ${game.entry}`} value={query} onChange={(e) => setQuery(e.target.value)} />
        {Object.keys(draft).length > 0 && <button className="btn" onClick={() => setDraft({})}>Back to the automatic order</button>}
      </div>
      {clashes.length > 0 && <p className="note" role="status">Playing more than once: {clashes.slice(0, 4).join(', ')}{clashes.length > 4 ? ` and ${clashes.length - 4} more` : ''}.</p>}
      {!shown.length && <p className="empty">No matches to show here.</p>}
      <div className="rounds">
        {blocks.map((b) => (
          <section key={b.round}>
            <h3>Round {b.round + 1}</h3>
            <ul className="moves">
              {b.items.map((m) => {
                const label = `${names.get(m.a)} against ${names.get(m.b)}`;
                return (
                  <li key={m.key}>
                    <span>{names.get(m.a)} <small className="muted">vs</small> {names.get(m.b)}</span>
                    <button className="btn" aria-label={`Swap sides, ${label}`} onClick={() => change(m, { home: m.b })}>Swap sides</button>
                    <select aria-label={`Round for ${label}`} value={m.round} onChange={(e) => change(m, { round: Number(e.target.value) })}>
                      {Array.from({ length: rounds + 1 }, (_, i) => <option key={i} value={i}>{i === rounds ? 'New round' : `Round ${i + 1}`}</option>)}
                    </select>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {shown.length > limit && <button className="btn" onClick={() => setLimit(limit + PAGE)}>Show more ({shown.length - limit} left)</button>}
    </>
  );
}

function MatchList({ draft, setDraft }) {
  const set = (i, map) => setDraft(draft.map((r, x) => (x === i ? { ...r, map } : r)));
  return (
    <>
      <datalist id="maps">{MAPS.map((m) => <option key={m} value={m} />)}</datalist>
      <ol className="moves match-list">
        {draft.map((r, i) => (
          <li key={i}>
            <b>Match {i + 1}</b>
            <input list="maps" aria-label={`Map for match ${i + 1}`} maxLength={MAX_MAP} value={r.map} onChange={(e) => set(i, e.target.value)} />
            <button className="btn" aria-label={`Remove match ${i + 1}`} disabled={draft.length < 2} onClick={() => setDraft(draft.filter((_, x) => x !== i))}>Remove</button>
          </li>
        ))}
      </ol>
      <button className="btn" disabled={draft.length >= MAX_MATCHES} onClick={() => setDraft([...draft, { from: null, map: MAPS[draft.length % MAPS.length] }])}>Add a match</button>
    </>
  );
}
