import { useState } from 'react';
import { nameKey, roundName } from '../lib/engine.js';
import ScoreInput from './ScoreInput.jsx';

const SECTION = 32; // entries per bracket section, one printed page each

export default function Knockout({ start = '', game, stage, sum, names, setResult, locked, printing }) {
  const { rounds, third } = sum;
  const size = stage.slots.length;
  const depth = Math.log2(SECTION);
  const sections = size > SECTION ? size / SECTION : 0;
  // `start` is a match position such as "1-3"; `sections` itself means the finals.
  const [section, setSection] = useState(() => {
    if (start === 'third') return sections;
    const [r, i] = start.split('-').map(Number);
    if (!rounds[r]?.[i]) return 0;
    return r < depth ? Math.floor((i * 2 ** (r + 1)) / SECTION) : sections;
  });
  const [query, setQuery] = useState('');
  const q = nameKey(query);

  const find = (text) => {
    setQuery(text);
    const k = nameKey(text);
    if (!k) return;
    const at = stage.slots.findIndex((id) => id && nameKey(names.get(id)).includes(k));
    if (at >= 0 && sections) setSection(Math.floor(at / SECTION));
  };

  const Side = ({ id, m, bye }) => (
    <div className={`side-row ${id && m.winner === id && !m.bye ? 'won' : ''} ${id && m.loser === id ? 'lost' : ''} ${q && id && nameKey(names.get(id)).includes(q) ? 'hit' : ''}`}>
      {id ? names.get(id) : <i>{bye ? 'Bye' : 'To be decided'}</i>}
    </div>
  );

  const match = (m, bestOf) => (
    <div className={`match ${m.bye ? 'bye' : ''}`}>
      {Side({ id: m.a, m, bye: m.bye })}
      {Side({ id: m.b, m, bye: m.bye })}
      {!m.bye && (
        <div className="result">
          {m.a && m.b
            ? <ScoreInput m={m} game={game} bestOf={bestOf} knockout results={stage.results} setResult={setResult} names={names} locked={locked} />
            : <span className="muted">Waiting for winners</span>}
        </div>
      )}
    </div>
  );

  const tree = (from, to, sec, title) => (
    <section className="tree" key={title ?? 'all'}>
      {title && <h3>{title}</h3>}
      <div className="scroll">
        <div className="bracket">
          {rounds.slice(from, to).map((round, i) => {
            const r = from + i;
            const per = sec == null ? round.length : SECTION / 2 ** (r + 1);
            const items = sec == null ? round : round.slice(sec * per, (sec + 1) * per);
            const bestOf = round.length === 1 ? stage.finalBestOf : stage.bestOf;
            return (
              <div className="col" key={r}>
                <h4>{roundName(round.length)}{game.series && <small>{bestOf === 1 ? 'Single game' : `Best of ${bestOf}`}</small>}</h4>
                <div className="cells">
                  {items.map((m) => <div className="cell" key={m.key}>{match(m, bestOf)}</div>)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );

  const finals = () => tree(depth, rounds.length, null, 'Finals');
  const part = (i) => tree(0, depth, i, `Section ${i + 1}`);

  return (
    <>
      <div className="filters no-print">
        {sections > 0 && (
          <label>Show{' '}
            <select value={section} onChange={(e) => setSection(Number(e.target.value))}>
              {Array.from({ length: sections }, (_, i) => <option key={i} value={i}>Section {i + 1} of {sections}</option>)}
              <option value={sections}>Finals</option>
            </select>
          </label>
        )}
        <input type="search" placeholder={`Find a ${game.entry}`} aria-label={`Find a ${game.entry}`} value={query} onChange={(e) => find(e.target.value)} />
        {sections > 0 && <span className="muted">Section winners move on to the finals.</span>}
      </div>
      {!sections && tree(0, rounds.length, null)}
      {sections > 0 && (printing
        ? <>{Array.from({ length: sections }, (_, i) => part(i))}{finals()}</>
        : section === sections ? finals() : part(section))}
      {third && (!sections || printing || section === sections) && (
        <section className="third"><h3>Third place</h3>{match(third, stage.bestOf)}</section>
      )}
    </>
  );
}
