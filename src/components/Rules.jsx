import { useState } from 'react';
import { FF_PLACEMENT } from '../games.js';
import { MAX_RULE, MAX_RULE_LINES, MAX_RULE_SECTIONS } from '../lib/schema.js';
import { ask } from './Dialog.jsx';

/** The rules as they follow from the draw settings, shown until the organiser writes their own. */
function standardRules(game, t) {
  const stage = t.stages.findLast((s) => s.kind !== 'knockout');
  const ko = t.stages.find((s) => s.kind === 'knockout');
  const length = (n) => (n === 1 ? 'a single game' : `best of ${n}`);
  if (game.kind === 'lobby') {
    const matches = stage?.matches ?? 3;
    return [{ title: 'How it works', lines: [
      `Squads are drawn into lobbies of up to ${stage?.size ?? 12}.`,
      `Every lobby plays ${matches} ${matches === 1 ? 'match' : 'matches'}. Points from all of them are added up.`,
      ...(stage?.groups.length !== 1 ? [`The top ${stage?.qualify ?? 6} of each lobby go through. Points start again from zero.`] : []),
      'When one lobby is left, it is the grand final.',
      game.tiebreak,
      'A squad that did not play scores nothing for that match.',
    ] }];
  }
  const out = [];
  if (stage || !t.stages.length) {
    out.push({ title: stage?.name ?? 'Groups', lines: [
      ...(game.series ? [`Each series is ${length(stage?.bestOf ?? 3)}.`] : []),
      `Each pair meets ${stage?.legs === 2 ? 'twice' : 'once'}.`,
      ...(!stage?.final ? [`The top ${stage?.qualify ?? 2} of each group go through to the knockout.`] : []),
      game.tiebreak,
    ] });
  }
  if (!stage?.final) {
    out.push({ title: 'Knockout', lines: [
      'Lose once and you are out.',
      game.series
        ? `Each series is ${length(ko?.bestOf ?? 3)}. The final is ${length(ko?.finalBestOf ?? 5)}.`
        : 'A level score is settled on penalties.',
      `If the numbers do not fill the bracket, some ${game.entries} get a bye into round two.`,
      `${game.entries[0].toUpperCase() + game.entries.slice(1)} from the same group are kept apart in the first round where possible.`,
    ] });
  }
  return out;
}

/** Always read from the draw, so it cannot disagree with how results are scored. */
function Points({ game, t }) {
  const stage = t.stages.findLast((s) => s.kind !== 'knockout');
  if (!stage && t.stages.length) return null;
  let rows;
  if (game.kind === 'lobby') {
    rows = [...(stage?.placement ?? FF_PLACEMENT).map((p, i) => [i === 0 ? '1 (Booyah)' : i + 1, p]), ['Each kill', stage?.killPoints ?? 1]];
  } else {
    const pts = stage?.points ?? game.points;
    rows = [['Win', pts.win], ...(!game.series || stage?.bestOf === 2 ? [['Draw', pts.draw]] : []), ['Loss', pts.loss]];
  }
  return (
    <section className="box">
      <h2>Points</h2>
      <table>
        <thead><tr><th>{game.kind === 'lobby' ? 'Place' : 'Result'}</th><th className="n">Points</th></tr></thead>
        <tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td className="n">{v}</td></tr>)}</tbody>
      </table>
    </section>
  );
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const toLines = (text) => text.split(/\r?\n/).map((x) => x.replace(/^\s*[-•*]\s+/, '').trim()).filter(Boolean);
const toDraft = (sections) => sections.map((s, key) => ({ key, title: s.title, text: s.lines.join('\n') }));

function Editor({ custom, standard, setRules, onClose }) {
  const [base, setBase] = useState(custom);
  const [draft, setDraft] = useState(() => toDraft(custom ?? standard));
  const change = (key, patch) => setDraft((d) => d.map((s) => (s.key === key ? { ...s, ...patch } : s)));

  const sections = draft.map((s) => ({ title: s.title.trim(), lines: toLines(s.text) })).filter((s) => s.title || s.lines.length);
  const problems = [];
  if (!sections.length) problems.push('Write at least one section, or go back to the standard rules.');
  if (sections.some((s) => !s.title)) problems.push('Every section needs a heading.');
  if (sections.some((s) => s.lines.length > MAX_RULE_LINES)) problems.push(`A section can have up to ${MAX_RULE_LINES} rules. Split the long one in two.`);
  if (sections.some((s) => s.lines.some((x) => x.length > MAX_RULE))) problems.push(`Keep each rule under ${MAX_RULE} characters.`);
  const outdated = !same(custom, base);

  // If another organiser saved these rules first, theirs stand.
  const put = (next) => { setRules((now) => (same(now, base) ? next : now)); onClose(); };
  const reset = async () => {
    if (await ask({ title: 'Go back to the standard rules?', body: 'The rules you wrote for this game will be deleted. This cannot be undone.', actions: [['yes', 'Use standard rules', 'danger']] })) put(undefined);
  };

  return (
    <section className="rules-editor no-print" aria-label="Edit rules">
      <div className="editor-bar">
        <p>Write one rule per line. Visitors see the changes as soon as you save.</p>
        <div className="row">
          {base && <button className="btn" disabled={outdated} onClick={reset}>Use standard rules</button>}
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn main" disabled={outdated || problems.length > 0 || same(sections, base ?? standard)} onClick={() => put(sections)}>Save rules</button>
        </div>
      </div>
      <div role="status">
        {outdated && (
          <p className="problem">Another device changed these rules while you were editing. Copy anything you want to keep first.{' '}
            <button className="btn" onClick={() => { setBase(custom); setDraft(toDraft(custom ?? standard)); }}>Load the latest</button>
          </p>
        )}
        {problems.map((x) => <p className="problem" key={x}>{x}</p>)}
      </div>
      {draft.map((s, i) => (
        <section className="box" key={s.key}>
          <label className="field"><span>Heading</span><input type="text" maxLength="80" value={s.title} onChange={(e) => change(s.key, { title: e.target.value })} /></label>
          <label className="field"><span>Rules</span><textarea rows={Math.min(16, Math.max(5, s.text.split('\n').length + 1))} value={s.text} onChange={(e) => change(s.key, { text: e.target.value })} /></label>
          <div><button className="link" aria-label={`Remove section ${s.title || i + 1}`} onClick={() => setDraft((d) => d.filter((x) => x.key !== s.key))}>Remove section</button></div>
        </section>
      ))}
      {draft.length < MAX_RULE_SECTIONS && <button className="btn" onClick={() => setDraft((d) => [...d, { key: Math.max(-1, ...d.map((x) => x.key)) + 1, title: '', text: '' }])}>Add a section</button>}
      <p className="muted">The points table is not edited here. It always shows the points used for scoring, which are set when you make the draw.</p>
    </section>
  );
}

export default function Rules({ game, t, canEdit, rules, setRules }) {
  const [editing, setEditing] = useState(false);
  const standard = standardRules(game, t);
  const open = canEdit && editing;
  return (
    <>
      <div className="bar">
        <div>
          <h1>Rules</h1>
          {!rules && <p className="muted">{t.stages.length ? 'These are the settings of the current tournament.' : 'These are the usual settings. They can change when the draw is made.'}</p>}
          {rules && canEdit && <p className="muted no-print">You wrote these rules, so they do not change by themselves when the draw settings do.</p>}
        </div>
        {canEdit && !open && <button className="btn main no-print" onClick={() => setEditing(true)}>Edit rules</button>}
      </div>
      {open && <Editor custom={rules} standard={standard} setRules={setRules} onClose={() => setEditing(false)} />}
      <div className={`two rulebook ${open ? 'print-only' : ''}`}>
        <Points game={game} t={t} />
        {(rules ?? standard).map((s, i) => (
          <section className="box" key={i}>
            <h2>{s.title}</h2>
            {s.lines.length > 0 && <ul>{s.lines.map((x, j) => <li key={j}>{x}</li>)}</ul>}
          </section>
        ))}
      </div>
    </>
  );
}
