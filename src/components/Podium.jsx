import Badge from './Badge.jsx';

/** Entries: { id, name } for second, first, third. */
export default function Podium({ first, second, third }) {
  return (
    <ol className="podium" aria-label="Podium">
      {[[1, first], [2, second], [3, third]].map(([n, x]) => x && (
        <li key={n} className={`p${n}`}>
          <Badge id={x.id} name={x.name} big />
          <b>{x.name}</b>
          <span className="step">{n}</span>
        </li>
      ))}
    </ol>
  );
}
