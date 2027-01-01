import { useMemo, useRef, useState } from 'react';
import { compareLobby, groupName, nameKey, summarize } from '../lib/engine.js';
import { download } from '../store.js';
import { StagePicker } from './Sheet.jsx';
import { useLiveRows } from '../lib/useLiveRows.js';
import Badge from './Badge.jsx';

const csvCell = (v) => {
  // Quote, and stop spreadsheets from running a team name as a formula.
  const s = typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : String(v);
  return `"${s.replace(/"/g, '""')}"`;
};

export default function Tables({ game, t, printing }) {
  // Knockouts have no points, so only the group and lobby stages appear here.
  const stages = t.stages.filter((s) => s.kind !== 'knockout');
  const [picked, setPicked] = useState(null);
  const [view, setView] = useState('groups');
  const [query, setQuery] = useState('');
  const index = Math.min(picked ?? Infinity, stages.length - 1);
  const stage = stages[index];
  const sum = useMemo(() => stage && summarize(stage), [stage]);
  const board = useRef(null);
  useLiveRows(board, sum);
  const names = useMemo(() => new Map(t.teams.map((x) => [x.id, x.name])), [t.teams]);

  if (!stage) {
    return (
      <>
        <h2>Points table</h2>
        <p className="empty">
          {t.stages.length ? 'This tournament is a straight knockout, so there is no points table. ' : 'The table fills in once the draw is made and results are entered. '}
          <a href={`#/${game.id}/sheet`}>Open the tie sheet</a>
        </p>
      </>
    );
  }

  const lobby = stage.kind === 'lobby';
  const cols = lobby
    ? [['p', 'M', 'Matches'], ['booyah', 'B', 'Booyahs'], ['place', 'Place', 'Placement points'], ['kills', 'Kills', 'Kills'], ['pts', 'Total', 'Total points']]
    : [['p', 'P', 'Played'], ['w', 'W', 'Won'], ['d', 'D', 'Drawn'], ['l', 'L', 'Lost'], ['f', ...game.scoreFor], ['a', ...game.scoreAgainst], ['diff', ...game.diff], ['pts', 'Pts', 'Points']]
      .filter(([k]) => k !== 'd' || !game.series || stage.bestOf === 2);
  const word = lobby ? 'Lobby' : 'Group';
  const many = stage.groups.length > 1;
  const combined = lobby && many && view === 'all';
  const tables = combined
    ? [{ title: 'All lobbies combined', rows: sum.tables.flat().sort(compareLobby) }]
    : sum.tables.map((rows, g) => ({ title: many ? `${word} ${groupName(g)}` : stage.name, rows, cut: sum.final ? 0 : stage.qualify }));
  const q = printing ? '' : nameKey(query);
  const shown = q ? tables.filter((x) => x.rows.some((r) => nameKey(names.get(r.id)).includes(q))) : tables;

  const exportCsv = () => {
    const lines = [[word, 'Rank', 'Name', ...cols.map((c) => c[2])]];
    tables.forEach((x) => x.rows.forEach((r, i) => lines.push([x.title, i + 1, names.get(r.id), ...cols.map(([k]) => r[k])])));
    download(`${game.id}-points-table.csv`, `\ufeff${lines.map((l) => l.map(csvCell).join(',')).join('\r\n')}`, 'text/csv');
  };

  return (
    <>
      <StagePicker stages={stages} index={index} onPick={setPicked} />
      <div className="bar">
        <div>
          <h2><span className="print-only">NSC Esports, {game.name}: </span>{stage.name} points</h2>
          <p className="muted">{sum.done.toLocaleString()} of {sum.total.toLocaleString()} matches played. {game.tiebreak}</p>
        </div>
        <div className="row no-print">
          <button className="btn" onClick={exportCsv}>Export CSV</button>
          <button className="btn" onClick={() => window.print()}>Print</button>
        </div>
      </div>
      {sum.champion && <p className="champion"><span>Champion: <b>{names.get(sum.champion)}</b></span></p>}
      <div className="filters no-print">
        {lobby && many && (
          <label>Show{' '}
            <select value={view} onChange={(e) => setView(e.target.value)}>
              <option value="groups">Each lobby</option>
              <option value="all">All lobbies combined</option>
            </select>
          </label>
        )}
        <input type="search" placeholder={`Find a ${game.entry}`} aria-label={`Find a ${game.entry}`} value={query} onChange={(e) => setQuery(e.target.value)} />
        {!sum.final && !combined && <span className="key">Qualifying places</span>}
      </div>
      {!shown.length && <p className="empty">Nobody by that name.</p>}
      <div ref={board} className={`standings ${shown.length > 1 ? 'grid' : ''}`}>
        {shown.map((x) => (
          <div className="scroll" key={x.title}>
            <table>
              <caption>{x.title}</caption>
              <thead><tr><th className="n">#</th><th>{game.entry[0].toUpperCase() + game.entry.slice(1)}</th>{cols.map(([k, s, l]) => <th key={k} className="n"><abbr title={l}>{s}</abbr></th>)}</tr></thead>
              <tbody>
                {x.rows.map((r, i) => (
                  <tr key={r.id} data-row={r.id} data-score={`${r.pts}/${r.p}`} className={`${i < x.cut ? 'in' : ''} ${q && nameKey(names.get(r.id)).includes(q) ? 'hit' : ''}`}>
                    <td className="n">{i + 1}</td>
                    <th scope="row"><a className="who" href={`#/${game.id}/team/${r.id}`}><Badge id={r.id} name={names.get(r.id)} />{names.get(r.id)}</a></th>
                    {cols.map(([k]) => <td key={k} className={`n ${k === 'pts' ? 'pts' : ''}`}>{k === 'diff' && r[k] > 0 ? `+${r[k]}` : r[k]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </>
  );
}
