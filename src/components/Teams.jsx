import { memo, useMemo, useState } from 'react';
import { nameKey, parseNames } from '../lib/engine.js';
import { emptyTournament } from '../store.js';
import { MAX_NAME } from '../lib/schema.js';
import { ask } from './Dialog.jsx';
import Badge from './Badge.jsx';

const TeamRow = memo(function TeamRow({ game, team, index, locked, canEdit, onRename, onRemove }) {
  const [name, setName] = useState(team.name);
  const commit = () => {
    if (name.trim() === team.name) return setName(team.name);
    if (!onRename(team.id, name.trim())) setName(team.name);
  };
  return (
    <li>
      <span className="num">{index + 1}</span>
      <Badge id={team.id} name={team.name} />
      {canEdit ? <input
        aria-label={`Name of entry ${index + 1}`}
        value={name} maxLength={MAX_NAME}
        onChange={(e) => setName(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      /> : <span className="name">{team.name}</span>}
      <a className="link" href={`#/${game.id}/team/${team.id}`} aria-label={`Profile of ${team.name}`}>Profile</a>
      {canEdit && !locked && <button className="link" onClick={() => onRemove(team.id)} aria-label={`Remove ${team.name}`}>Remove</button>}
    </li>
  );
});

export default function Teams({ game, t, update, canEdit }) {
  const [text, setText] = useState('');
  const [count, setCount] = useState('16');
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState('');
  const pending = useMemo(() => parseNames(text).length, [text]);
  const drawn = useMemo(
    () => new Set(t.stages[0] ? (t.stages[0].groups?.flat() ?? t.stages[0].slots.filter(Boolean)) : []),
    [t.stages],
  );

  const addNames = (names) => {
    const seen = new Set(t.teams.map((x) => nameKey(x.name)));
    const fresh = [];
    const skipped = [];
    for (const long of names) {
      const n = long.slice(0, MAX_NAME).trim();
      if (seen.has(nameKey(n))) skipped.push(n);
      else { seen.add(nameKey(n)); fresh.push(n); }
    }
    if (fresh.length) {
      update((s) => {
        // May run again on top of another organiser's list, so check names once more.
        const have = new Set(s.teams.map((x) => nameKey(x.name)));
        const add = fresh.filter((name) => !have.has(nameKey(name)));
        return { ...s, nextId: s.nextId + add.length, teams: [...s.teams, ...add.map((name, i) => ({ id: `t${s.nextId + i}`, name }))] };
      });
    }
    setMsg(`Added ${fresh.length}.${skipped.length ? ` Skipped ${skipped.length} already on the list: ${skipped.slice(0, 5).join(', ')}${skipped.length > 5 ? '…' : ''}` : ''}`);
  };

  const submit = (e) => {
    e.preventDefault();
    addNames(parseNames(text));
    setText('');
  };

  const addNumbered = (e) => {
    e.preventDefault();
    const n = Math.floor(Number(count));
    if (!(n >= 1 && n <= 5000)) return setMsg('Enter a number from 1 to 5000. You can add more batches after that.');
    const label = game.entry[0].toUpperCase() + game.entry.slice(1);
    const taken = new Set(t.teams.map((x) => nameKey(x.name)));
    const names = [];
    for (let i = 1; names.length < n; i++) if (!taken.has(nameKey(`${label} ${i}`))) names.push(`${label} ${i}`);
    addNames(names);
  };

  const rename = (id, name) => {
    if (!name) return false;
    if (t.teams.some((x) => x.id !== id && nameKey(x.name) === nameKey(name))) {
      setMsg(`"${name}" is already on the list.`);
      return false;
    }
    update((s) => ({ ...s, teams: s.teams.map((x) => (x.id === id ? { ...x, name } : x)) }));
    return true;
  };

  const remove = (id) => update((s) => (s.stages.length && [s.stages[0].groups?.flat() ?? s.stages[0].slots].flat().includes(id) ? s : { ...s, teams: s.teams.filter((x) => x.id !== id) }));

  const reset = async () => {
    if (await ask({ title: `Clear ${game.name}?`, body: `This deletes all ${game.entries}, draws and results. It cannot be undone. The trophy room is kept.`, actions: [['yes', 'Clear everything', 'danger']] })) {
      update(emptyTournament);
      setMsg('');
    }
  };

  const q = nameKey(query);
  return (
    <div className={canEdit ? 'split' : ''}>
      {canEdit && <div className="side">
        <form onSubmit={submit}>
          <h2>Add {game.entries}</h2>
          <label htmlFor="names">Type or paste as many names as you like, one per line or separated by commas.</label>
          <textarea id="names" rows="10" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn main" disabled={!pending}>{pending ? `Add ${pending} ${pending === 1 ? game.entry : game.entries}` : `Add ${game.entries}`}</button>
        </form>
        <form onSubmit={addNumbered}>
          <label htmlFor="howmany">No names yet? Add numbered places and rename them later.</label>
          <div className="row">
            <input id="howmany" className="short" type="number" min="1" max="5000" value={count} onChange={(e) => setCount(e.target.value)} />
            <button className="btn">Add numbered {game.entries}</button>
          </div>
        </form>
        <p role="status">{msg}</p>
      </div>}

      <section>
        <div className="bar">
          <h2>{t.teams.length} {t.teams.length === 1 ? game.entry : game.entries}</h2>
          {t.teams.length > 0 && <input type="search" placeholder="Find by name" aria-label="Find by name" value={query} onChange={(e) => setQuery(e.target.value)} />}
          {t.teams.length > 1 && (canEdit || t.stages.length > 0) && <a className="btn main" href={`#/${game.id}/sheet`}>{t.stages.length ? 'Open tie sheet' : 'Make tie sheet'}</a>}
        </div>
        {canEdit && drawn.size > 0 && <p className="note">The draw is made, so {game.entries} in it can be renamed but not removed. {t.stages.at(-1).kind === 'knockout' ? <>{t.stages.length === 1 ? 'To change who meets whom, or bring in a new one' : 'To change who meets whom'}, use the edit button on the <a href={`#/${game.id}/sheet`}>tie sheet</a>.</> : <>To move one, take one out or add a new one, use the edit button on the <a href={`#/${game.id}/sheet`}>tie sheet</a>.</>}</p>}
        {t.teams.length === 0
          ? <p className="empty">{canEdit ? `The list is empty. Add at least two ${game.entries} to make a tie sheet.` : `No ${game.entries} are registered yet.`}</p>
          : (
            <ol className="teams">
              {t.teams.map((x, i) => (!q || nameKey(x.name).includes(q)) && (
                <TeamRow key={x.id} game={game} team={x} index={i} canEdit={canEdit} locked={drawn.has(x.id)} onRename={rename} onRemove={remove} />
              ))}
            </ol>
          )}
        {canEdit && t.teams.length > 0 && <button className="link danger" onClick={reset}>Clear {game.name} and start over</button>}
      </section>
    </div>
  );
}
