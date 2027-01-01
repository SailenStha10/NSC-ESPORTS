import { seriesScores } from '../lib/engine.js';

const toScore = (v) => (v === '' ? null : Math.min(999, Math.max(0, Math.floor(Number(v)) || 0)));

/** Series: pick a legal score. Otherwise: type both scores, plus a shoot-out winner if needed. */
export default function ScoreInput({ m, game, bestOf, knockout, results, setResult, names, locked }) {
  const res = results[m.key];
  const valid = res?.s && m.a in res.s && m.b in res.s;
  const a = valid ? res.s[m.a] : null;
  const b = valid ? res.s[m.b] : null;
  const label = `${names.get(m.a)} against ${names.get(m.b)}`;

  if (locked) {
    if (a == null || b == null) return <span className="score final todo">vs</span>;
    return <span className="score final">{a} - {b}{a === b && res.pen && <small>{names.get(res.pen)} on penalties</small>}</span>;
  }

  if (game.series) {
    return (
      <select
        className="score" aria-label={`Score, ${label}`}
        value={a == null || b == null ? '' : `${a}-${b}`}
        onChange={(e) => {
          if (!e.target.value) return setResult(m.key, null);
          const [x, y] = e.target.value.split('-').map(Number);
          setResult(m.key, { s: { [m.a]: x, [m.b]: y } });
        }}
      >
        <option value="">Score</option>
        {seriesScores(bestOf).map(([x, y]) => <option key={`${x}-${y}`} value={`${x}-${y}`}>{x} - {y}</option>)}
      </select>
    );
  }

  const set = (x, y) => setResult(m.key, x == null && y == null ? null : { s: { [m.a]: x, [m.b]: y } });
  const box = (id, value, change) => (
    <input
      type="number" min="0" inputMode="numeric" value={value ?? ''}
      aria-label={`Goals for ${names.get(id)}, ${label}`} onChange={(e) => change(toScore(e.target.value))}
    />
  );
  return (
    <span className="score">
      {box(m.a, a, (v) => set(v, b))}
      <span aria-hidden="true">-</span>
      {box(m.b, b, (v) => set(a, v))}
      {knockout && a != null && a === b && (
        <select
          aria-label={`Shoot-out winner, ${label}`} value={res.pen ?? ''}
          onChange={(e) => setResult(m.key, { s: res.s, ...(e.target.value && { pen: e.target.value }) })}
        >
          <option value="">Penalties won by</option>
          <option value={m.a}>{names.get(m.a)}</option>
          <option value={m.b}>{names.get(m.b)}</option>
        </select>
      )}
    </span>
  );
}
