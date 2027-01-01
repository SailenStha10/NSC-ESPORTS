import { useMemo, useState } from 'react';
import { groupName, nameKey, readResult } from '../lib/engine.js';
import ScoreInput from './ScoreInput.jsx';

const PAGE = 100;

export default function League({ start, game, stage, sum, names, setResult, locked, printing }) {
  const many = stage.groups.length > 1;
  const [picked, setGroup] = useState(stage.groups[start] ? start : '0');
  // The group being looked at can be removed on another device.
  const group = picked === 'all' || stage.groups[picked] ? picked : '0';
  const [show, setShow] = useState('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const q = nameKey(query);

  const list = useMemo(() => sum.matches.filter((m) => {
    if (printing) return true;
    // A name search looks through every group.
    if (q) { if (![m.a, m.b].some((id) => nameKey(names.get(id)).includes(q))) return false; }
    else if (group !== 'all' && m.g !== Number(group)) return false;
    return show === 'all' || !readResult(stage.results[m.key], m.a, m.b);
  }).sort((x, y) => x.g - y.g || x.round - y.round), [sum.matches, stage.results, names, q, group, show, printing]);

  const shown = printing ? list : list.slice(0, limit);
  const blocks = [];
  for (const m of shown) {
    const last = blocks.at(-1);
    if (last && last.g === m.g && last.round === m.round) last.items.push(m);
    else blocks.push({ g: m.g, round: m.round, items: [m] });
  }

  return (
    <>
      <div className="filters no-print">
        {many && (
          <label>Group{' '}
            <select value={group} disabled={!!q} onChange={(e) => { setGroup(e.target.value); setLimit(PAGE); }}>
              <option value="all">All groups</option>
              {stage.groups.map((_, i) => <option key={i} value={i}>Group {groupName(i)}</option>)}
            </select>
          </label>
        )}
        <label>Matches{' '}
          <select value={show} onChange={(e) => setShow(e.target.value)}>
            <option value="all">All</option>
            <option value="todo">Still to play</option>
          </select>
        </label>
        <input type="search" placeholder={`Find a ${game.entry}`} aria-label={`Find a ${game.entry}`} value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} />
      </div>
      {!list.length && <p className="empty">No matches to show here.</p>}
      <div className="rounds">
        {blocks.map((b) => (
          <section key={`${b.g}-${b.round}`}>
            <h3>{many && `Group ${groupName(b.g)}, `}Round {b.round + 1}</h3>
            <ul className="fixtures">
              {b.items.map((m) => {
                const r = readResult(stage.results[m.key], m.a, m.b);
                return (
                  <li key={m.key}>
                    <span className={r && r.a > r.b ? 'won' : ''}>{names.get(m.a)}</span>
                    <ScoreInput m={m} game={game} bestOf={stage.bestOf} results={stage.results} setResult={setResult} names={names} locked={locked} />
                    <span className={r && r.b > r.a ? 'won' : ''}>{names.get(m.b)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {shown.length < list.length && (
        <button className="btn no-print" onClick={() => setLimit(limit + PAGE)}>Show more ({(list.length - shown.length).toLocaleString()} left)</button>
      )}
    </>
  );
}
