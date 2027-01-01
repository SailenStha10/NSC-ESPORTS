import { useState } from 'react';
import { groupName, lostResults, nameKey, regroup, summarize } from '../lib/engine.js';
import { MAX_NAME } from '../lib/schema.js';
import { ask } from './Dialog.jsx';

const PAGE = 24;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Change who is in each group, and their names. Nothing is saved until Save is pressed. */
export default function GroupEditor({ game, t, index, update, onClose }) {
  const stage = t.stages[index];
  const lobby = stage.kind === 'lobby';
  const word = lobby ? 'Lobby' : 'Group';
  const [base, setBase] = useState(stage.groups);
  const fresh = (groups) => groups.map((ids, from) => ({ from, ids }));
  const [draft, setDraft] = useState(() => fresh(stage.groups));
  const [renamed, setRenamed] = useState({});
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const many = base.length > 1;
  const title = (g) => (many ? `${word} ${groupName(g)}` : stage.name);
  const saved = new Map(t.teams.map((x) => [x.id, x.name]));
  const nameOf = (id) => renamed[id] ?? saved.get(id) ?? '';
  const placed = new Set(draft.flatMap((g) => g.ids));
  // Later stages can only take entries that were in the first draw.
  const first = index > 0 ? new Set(t.stages[0].groups.flat()) : null;
  const spare = t.teams.filter((x) => !placed.has(x.id) && (!first || first.has(x.id))).map((x) => x.id);

  // `to` is a group's position, or 'out'.
  const move = (id, to) => setDraft((d) => d.map((g, i) => {
    const ids = g.ids.filter((x) => x !== id);
    return { ...g, ids: String(i) === to ? [...ids, id] : ids };
  }));

  const taken = new Map();
  for (const x of t.teams) taken.set(nameKey(nameOf(x.id)), (taken.get(nameKey(nameOf(x.id))) ?? 0) + 1);
  const badName = (id) => !nameOf(id).trim() || taken.get(nameKey(nameOf(id))) > 1;

  const problems = [];
  draft.forEach((g, i) => {
    if (g.ids.length === 1) problems.push(`${title(i)} needs at least two ${game.entries}.`);
    if (lobby && g.ids.length > stage.size) problems.push(`${title(i)} has ${g.ids.length} ${game.entries}, and the limit is ${stage.size}. Move ${g.ids.length - stage.size} out.`);
  });
  const filled = draft.filter((g) => g.ids.length).length;
  if (!filled) problems.push(`Keep at least two ${game.entries} in the draw.`);
  else if (many && filled < 2) problems.push(`Keep at least two ${lobby ? 'lobbies' : 'groups'}. To play as one, delete this draw and make it again.`);
  if (Object.keys(renamed).some((id) => saved.has(id) && badName(id))) problems.push('Every name must be filled in and different from the others.');

  const moved = !same(draft.map((g) => g.ids), base);
  const names = Object.entries(renamed).filter(([id, n]) => saved.has(id) && n.trim() !== saved.get(id));
  const outdated = !same(stage.groups, base);
  const next = moved ? regroup(stage, draft) : stage;
  const lost = moved ? lostResults(stage, next) : 0;
  const reopened = moved && lobby && summarize(stage).done > 0;

  const save = async () => {
    if (lost && !await ask({
      title: 'Save and remove results?',
      body: `${lost} entered ${lost === 1 ? 'result no longer fits' : 'results no longer fit'} the new ${lobby ? 'lobbies' : 'groups'} and will be deleted. This cannot be undone.`,
      actions: [['yes', 'Save and remove them', 'danger']],
    })) return;
    update((s) => {
      const changes = new Map(names.map(([id, n]) => [id, n.trim()]));
      const teams = changes.size ? s.teams.map((x) => (changes.has(x.id) ? { ...x, name: changes.get(x.id) } : x)) : s.teams;
      const now = s.stages[index];
      // If another organiser changed these groups first, theirs stand.
      if (!moved || s.stages.length !== index + 1 || now.id !== stage.id || !same(now.groups, base)) return { ...s, teams };
      const have = new Set(s.teams.map((x) => x.id));
      const safe = draft.map((g) => ({ ...g, ids: g.ids.filter((id) => have.has(id)) }));
      return { ...s, teams, stages: [...s.stages.slice(0, -1), regroup(now, safe)] };
    });
    onClose();
  };

  const q = nameKey(query);
  const hit = (id) => q && nameKey(nameOf(id)).includes(q);
  const shown = draft.map((g, i) => ({ ...g, i })).filter((g) => !q || g.ids.some(hit));
  const spareShown = spare.filter((id) => !q || hit(id));

  const row = (id, at) => (
    <li key={id} className={hit(id) ? 'hit' : ''}>
      <input
        aria-label={`Name of ${saved.get(id)}`} aria-invalid={badName(id)} maxLength={MAX_NAME}
        value={nameOf(id)} onChange={(e) => setRenamed((r) => ({ ...r, [id]: e.target.value }))}
      />
      <select aria-label={`Place ${nameOf(id)} in`} value={at} onChange={(e) => move(id, e.target.value)}>
        {draft.map((g, i) => <option key={i} value={i}>{many ? title(i) : 'In the draw'}</option>)}
        <option value="out">Not in the draw</option>
      </select>
    </li>
  );

  return (
    <section className="group-editor no-print" aria-label={`Edit ${lobby ? 'lobbies' : 'groups'}`}>
      <div className="editor-bar">
        <p>{many
          ? `Rename a ${game.entry}, or use the menu beside it to move it. To swap two, move each one across.`
          : `Rename a ${game.entry}, or use the menu beside it to take it out of the draw.`}</p>
        <div className="row">
          {many && <button className="btn" onClick={() => { setDraft((d) => [...d, { from: null, ids: [] }]); setQuery(''); setLimit(Infinity); }}>Add a {word.toLowerCase()}</button>}
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn main" disabled={outdated || problems.length > 0 || (!moved && !names.length)} onClick={save}>Save changes</button>
        </div>
      </div>
      <div role="status">
        {outdated && (
          <p className="problem">Another device changed these {lobby ? 'lobbies' : 'groups'} while you were editing.{' '}
            <button className="btn" onClick={() => { setBase(stage.groups); setDraft(fresh(stage.groups)); }}>Load the latest</button>
          </p>
        )}
        {problems.slice(0, 4).map((x) => <p className="problem" key={x}>{x}</p>)}
        {lost > 0 && <p className="note">{lost} entered {lost === 1 ? 'result' : 'results'} will be removed by this change.</p>}
        {reopened && <p className="note">A squad that joins a lobby needs a place, or &quot;Did not play&quot;, for the matches that lobby has already played.</p>}
      </div>
      {(many || placed.size > 12) && <input type="search" placeholder={`Find a ${game.entry}`} aria-label={`Find a ${game.entry}`} value={query} onChange={(e) => setQuery(e.target.value)} />}
      <div className="group-cards">
        {shown.slice(0, limit).map((g) => (
          <section key={g.i}>
            <h3>{title(g.i)} <small>{g.ids.length}{lobby ? ` of ${stage.size}` : ''} {game.entries}</small></h3>
            {g.ids.length ? <ul>{g.ids.map((id) => row(id, String(g.i)))}</ul> : <p className="empty">Empty. It is removed when you save, unless you move {game.entries} here.</p>}
          </section>
        ))}
        {spareShown.length > 0 && (
          <section className="spare">
            <h3>Not in the draw <small>{spare.length} {spare.length === 1 ? game.entry : game.entries}</small></h3>
            <ul>{spareShown.slice(0, 50).map((id) => row(id, 'out'))}</ul>
            {spareShown.length > 50 && <p className="muted">Showing 50. Search to find the others.</p>}
          </section>
        )}
      </div>
      {shown.length > limit && <button className="btn" onClick={() => setLimit(limit + PAGE)}>Show more ({shown.length - limit} left)</button>}
      {index === 0 && <p className="muted">To bring in a new {game.entry}, <a href={`#/${game.id}/teams`}>add it to the list</a> first. Save your changes here before you go.</p>}
    </section>
  );
}
