import { useState } from 'react';
import { mapFor } from '../games.js';
import { DNP, groupName, lobbyKey, lobbyMatchDone, nameKey } from '../lib/engine.js';

function Entry({ stage, g, m, names, setResult, locked }) {
  const key = lobbyKey(g, m);
  const res = stage.results[key] ?? {};
  const group = stage.groups[g];
  const taken = new Set(group.map((id) => res[id]?.place));
  // A squad that was moved out may leave places higher than the number still here.
  const places = Math.max(group.length, ...[...taken].filter(Number.isInteger));
  const set = (id, patch) => setResult(key, (now) => ({ ...now, [id]: { place: null, kills: null, ...now?.[id], ...patch } }));

  return (
    <div className="scroll">
      <table className="entry">
        <thead><tr><th>Squad</th><th>Place</th><th>Kills</th><th className="n">Points</th></tr></thead>
        <tbody>
          {group.map((id) => {
            const e = res[id] ?? {};
            const played = e.place != null && e.place !== DNP;
            return (
              <tr key={id}>
                <th scope="row">{names.get(id)}</th>
                {locked && <><td>{e.place === DNP ? 'Did not play' : e.place ?? '–'}</td><td>{e.kills ?? '–'}</td></>}
                {!locked && <><td>
                  <select
                    aria-label={`Place for ${names.get(id)}`} value={e.place ?? ''}
                    onChange={(ev) => {
                      const v = ev.target.value;
                      set(id, v === DNP ? { place: DNP, kills: null } : { place: v ? Number(v) : null });
                    }}
                  >
                    <option value="">Not set</option>
                    {Array.from({ length: places }, (_, i) => <option key={i} value={i + 1} disabled={taken.has(i + 1) && e.place !== i + 1}>{i + 1}</option>)}
                    <option value={DNP}>Did not play</option>
                  </select>
                </td>
                <td>
                  <input
                    type="number" min="0" inputMode="numeric" aria-label={`Kills for ${names.get(id)}`}
                    disabled={e.place === DNP} value={e.kills ?? ''}
                    onChange={(ev) => set(id, { kills: ev.target.value === '' ? null : Math.min(999, Math.max(0, Math.floor(Number(ev.target.value)) || 0)) })}
                  />
                </td></>}
                <td className="n">{played ? (stage.placement[e.place - 1] ?? 0) + (e.kills ?? 0) * stage.killPoints : 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function Lobbies({ start = '', stage, names, setResult, locked, printing }) {
  const [g0, m0] = start.split('-').map(Number);
  const [picked, setG] = useState(stage.groups[g0] ? g0 : 0);
  // The lobby being looked at can be removed on another device.
  const g = stage.groups[picked] ? picked : 0;
  const [m, setM] = useState(m0 < stage.matches ? m0 : 0);
  const [query, setQuery] = useState('');
  const q = nameKey(query);
  const matches = Array.from({ length: stage.matches }, (_, i) => i);
  const done = (i) => matches.filter((x) => lobbyMatchDone(stage, i, x)).length;

  if (printing) {
    return (
      <div className="lobbyprint">
        {stage.groups.map((group, i) => (
          <table key={i}>
            <caption>{stage.groups.length > 1 ? `Lobby ${groupName(i)}` : stage.name}</caption>
            <thead><tr><th>Slot</th><th>Squad</th>{matches.map((x) => <th key={x}>M{x + 1} {mapFor(stage, x)}, place / kills</th>)}</tr></thead>
            <tbody>
              {group.map((id, slot) => (
                <tr key={id}>
                  <td>{slot + 1}</td><td>{names.get(id)}</td>
                  {matches.map((x) => {
                    const e = stage.results[lobbyKey(i, x)]?.[id];
                    return <td key={x}>{e?.place === DNP ? 'DNP' : e?.place ? `${e.place} / ${e.kills ?? 0}` : ''}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    );
  }

  return (
    <div className={stage.groups.length > 1 ? 'split narrow' : ''}>
      {stage.groups.length > 1 && (
        <div>
          <input type="search" placeholder="Find a squad" aria-label="Find a squad" value={query} onChange={(e) => setQuery(e.target.value)} />
          <ul className="lobbylist">
            {stage.groups.map((group, i) => {
              const hit = q && group.find((id) => nameKey(names.get(id)).includes(q));
              if (q && !hit) return null;
              return (
                <li key={i}>
                  <button aria-pressed={i === g} onClick={() => setG(i)}>
                    <b>Lobby {groupName(i)}</b>
                    <span>{hit ? names.get(hit) : `${group.length} squads, ${done(i)}/${stage.matches} played`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <section>
        <h3>{stage.groups.length > 1 ? `Lobby ${groupName(g)}` : 'All squads'}</h3>
        <div className="stages" role="group" aria-label="Match">
          {matches.map((x) => (
            <button key={x} aria-pressed={x === m} onClick={() => setM(x)}>
              Match {x + 1}<small>{lobbyMatchDone(stage, g, x) ? 'Done' : mapFor(stage, x)}</small>
            </button>
          ))}
        </div>
        <Entry key={`${g}-${m}`} stage={stage} g={g} m={m} names={names} setResult={setResult} locked={locked} />
        <p className="muted">{!locked && 'A match counts as done when every squad has a place or is marked as did not play. '}{!stage.maps && 'Maps are a suggested rotation.'}</p>
      </section>
    </div>
  );
}
