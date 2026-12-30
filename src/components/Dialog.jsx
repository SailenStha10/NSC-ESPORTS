import { useEffect, useRef, useState } from 'react';

let open = async () => null;

/** Ask a question. actions: [value, label, style]. Resolves to the value, or null if cancelled. */
export const ask = (question) => open(question);

export function DialogHost() {
  const [q, setQ] = useState(null);
  const ref = useRef(null);
  useEffect(() => {
    open = (question) => new Promise((resolve) => setQ({ ...question, resolve }));
  }, []);
  useEffect(() => { if (q) ref.current.showModal(); }, [q]);
  if (!q) return null;
  const answer = (v) => { q.resolve(v); setQ(null); };
  return (
    <dialog ref={ref} aria-labelledby="ask-title" onCancel={(e) => { e.preventDefault(); answer(null); }}>
      <h2 id="ask-title">{q.title}</h2>
      <p>{q.body}</p>
      <div className="row">
        <button className="btn" autoFocus onClick={() => answer(null)}>Cancel</button>
        {q.actions.map(([v, label, style = 'main']) => <button key={v} className={`btn ${style}`} onClick={() => answer(v)}>{label}</button>)}
      </div>
    </dialog>
  );
}
