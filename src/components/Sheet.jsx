import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addLateEntries, groupName, qualifiers, summarize } from '../lib/engine.js';
import Setup from './Setup.jsx';
import Lobbies from './Lobbies.jsx';
import League from './League.jsx';
import Knockout from './Knockout.jsx';
import Confetti from './Confetti.jsx';
import Progress from './Progress.jsx';
import { ask } from './Dialog.jsx';
import { play } from '../lib/sound.js';

export function StagePicker({ stages, index, onPick }) {
  if (stages.length < 2) return null;
  return (
    <div className="stages no-print" role="group" aria-label="Stage">
      {stages.map((s, i) => <button key={i} aria-pressed={i === index} onClick={() => onPick(i)}>{s.name}</button>)}
    </div>
  );
}

export default function Sheet({ game, t, update, printing, arg }) {
  const [picked, setPicked] = useState(null);
  const names = useMemo(() => new Map(t.teams.map((x) => [x.id, x.name])), [t.teams]);
  const index = Math.min(picked ?? Infinity, t.stages.length - 1);
  const stage = t.stages[index];
  const sum = useMemo(() => stage && summarize(stage), [stage]);
  const latest = index === t.stages.length - 1;

  // Celebrate and play sounds only for changes made here, not on opening the page.
  const before = useRef(null);
  const [party, setParty] = useState(false);
  useEffect(() => {
    const last = before.current;
    before.current = sum ? { index, count: t.stages.length, done: sum.done, champion: sum.champion } : { index: -1, count: 0 };
    if (!last || !sum) return;
    if (t.stages.length > last.count) return play('draw');
    if (last.index !== index) return setParty(false);
    if (sum.champion && !last.champion) { setParty(true); play('win'); }
    else {
      if (!sum.champion) setParty(false);
      if (sum.done > last.done) play('score');
    }
  }, [sum, index, t.stages.length]);

  const setResult = useCallback((key, value) => update((s) => ({
    ...s,
    stages: s.stages.map((x, i) => {
      if (i !== index) return x;
      const results = { ...x.results };
      if (value) results[key] = value;
      else delete results[key];
      return { ...x, results };
    }),
  })), [update, index]);

  const addStage = (st) => {
    update((s) => ({ ...s, stages: [...s.stages, st] }));
    setPicked(null);
  };

  if (!stage) {
    return (
      <>
        <h2>Make the tie sheet</h2>
        {t.teams.length < 2
          ? <p className="empty">Add at least two {game.entries} first. <a href={`#/${game.id}/teams`}>Add {game.entries}</a></p>
          : <Setup game={game} entrants={t.teams} onCreate={addStage} />}
      </>
    );
  }

  const inDraw = new Set(t.stages[0].groups?.flat() ?? t.stages[0].slots);
  const late = t.teams.filter((x) => !inDraw.has(x.id));
  const canAddLate = t.stages.length === 1 && stage.kind !== 'knockout';

  const undo = async () => {
    const played = Object.keys(stage.results).length;
    if (await ask({ title: 'Delete this draw?', body: `The ${stage.name} draw${played ? ' and every result in it' : ''} will be deleted. This cannot be undone.`, actions: [['yes', 'Delete the draw', 'danger']] })) {
      update((s) => ({ ...s, stages: s.stages.slice(0, -1) }));
      setPicked(null);
    }
  };

  const View = { lobby: Lobbies, league: League, knockout: Knockout }[stage.kind];
  return (
    <>
      <StagePicker stages={t.stages} index={index} onPick={setPicked} />
      <div className="bar">
        <div>
          <h2 className="stage-title"><span className="print-only">NSC Esports, {game.name}: </span>{stage.name}</h2>
          <Progress done={sum.done} total={sum.total} />
        </div>
        <div className="row no-print">
          <button className="btn" onClick={() => window.print()}>Print tie sheet</button>
          {latest && <button className="btn" onClick={undo}>Delete this draw</button>}
        </div>
      </div>

      {party && <Confetti />}
      {sum.champion && (
        <p className={`champion ${party ? 'pop' : ''}`}>
          <span>Champion: <b>{names.get(sum.champion)}</b></span>
          <a className="btn no-print" href={`#/${game.id}/hub`}>See the podium</a>
        </p>
      )}
      {!latest && <p className="note no-print">Results here are locked because the next stage is already drawn. Delete the next draw to change them.</p>}
      {late.length > 0 && latest && (
        <div className="note no-print">
          {late.length} {late.length === 1 ? game.entry : game.entries} not in the draw.{' '}
          {canAddLate
            ? <button className="btn" onClick={() => update((s) => ({ ...s, stages: [addLateEntries(s.stages[0], late.map((x) => x.id))] }))}>Add to the draw</button>
            : 'Delete back to the first draw and make it again to include them.'}
        </div>
      )}

      {latest && !sum.final && sum.done === sum.total && (
        <section className="next no-print">
          <h3>{stage.name} complete</h3>
          {sum.tiedCuts.length > 0 && (
            <p className="problem">
              Level at the qualifying line in {stage.kind === 'lobby' ? 'lobby' : 'group'} {sum.tiedCuts.slice(0, 8).map(groupName).join(', ')}{sum.tiedCuts.length > 8 ? '…' : ''}.
              The one earlier in the draw goes through unless you change a result.
            </p>
          )}
          <Setup key={index} game={game} entrants={qualifiers(sum.tables, stage.qualify)} stageNo={t.stages.length + 1} previous={stage} onCreate={addStage} />
        </section>
      )}

      <View key={`${index}:${arg}`} start={latest ? arg : undefined} game={game} stage={stage} sum={sum} names={names} setResult={setResult} locked={!latest} printing={printing} />
    </>
  );
}
