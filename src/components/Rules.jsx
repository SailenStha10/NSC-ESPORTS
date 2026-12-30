import { FF_PLACEMENT } from '../games.js';

export default function Rules({ game, t }) {
  const stage = t.stages.findLast((s) => s.kind !== 'knockout');
  const ko = t.stages.find((s) => s.kind === 'knockout');
  const live = t.stages.length > 0;
  const pts = stage?.points ?? game.points;
  const place = stage?.placement ?? FF_PLACEMENT;
  const kill = stage?.killPoints ?? 1;
  const length = (n) => (n === 1 ? 'a single game' : `best of ${n}`);
  return (
    <>
      <h1>Rules</h1>
      <p className="muted lead">{live ? 'These are the settings of the current tournament.' : 'These are the usual settings. You can change them when you make the draw.'}</p>
      <div className="two">
        {game.kind === 'lobby' ? (
          <>
            <section className="box">
              <h2>Points</h2>
              <table><thead><tr><th>Place</th><th className="n">Points</th></tr></thead><tbody>{place.map((p, i) => <tr key={i}><th scope="row">{i === 0 ? '1 (Booyah)' : i + 1}</th><td className="n">{p}</td></tr>)}<tr><th scope="row">Each kill</th><td className="n">{kill}</td></tr></tbody></table>
            </section>
            <section className="box">
              <h2>How it works</h2>
              <ul>
                <li>Squads are drawn into lobbies of up to {stage?.size ?? 12}.</li>
                <li>Every lobby plays {stage?.matches ?? 3} {(stage?.matches ?? 3) === 1 ? 'match' : 'matches'}. Points from all of them are added up.</li>
                {stage?.groups.length !== 1 && <li>The top {stage?.qualify ?? 6} of each lobby go through. Points start again from zero.</li>}
                <li>When one lobby is left, it is the grand final.</li>
                <li>{game.tiebreak}</li>
                <li>A squad that did not play scores nothing for that match.</li>
              </ul>
            </section>
          </>
        ) : (
          <>
            {(stage || !live) && (
              <section className="box">
                <h2>{stage?.name ?? 'Groups'}</h2>
                <table><thead><tr><th>Result</th><th className="n">Points</th></tr></thead><tbody>
                  <tr><th scope="row">Win</th><td className="n">{pts.win}</td></tr>
                  {(!game.series || stage?.bestOf === 2) && <tr><th scope="row">Draw</th><td className="n">{pts.draw}</td></tr>}
                  <tr><th scope="row">Loss</th><td className="n">{pts.loss}</td></tr>
                </tbody></table>
                <ul>
                  {game.series && <li>Each series is {length(stage?.bestOf ?? 3)}.</li>}
                  <li>Each pair meets {stage?.legs === 2 ? 'twice' : 'once'}.</li>
                  {!stage?.final && <li>The top {stage?.qualify ?? 2} of each group go through to the knockout.</li>}
                  <li>{game.tiebreak}</li>
                </ul>
              </section>
            )}
            {!stage?.final && (
              <section className="box">
                <h2>Knockout</h2>
                <ul>
                  <li>Lose once and you are out.</li>
                  {game.series
                    ? <li>Each series is {length(ko?.bestOf ?? 3)}. The final is {length(ko?.finalBestOf ?? 5)}.</li>
                    : <li>A level score is settled on penalties.</li>}
                  <li>If the numbers do not fill the bracket, some {game.entries} get a bye into round two.</li>
                  <li>{game.entries[0].toUpperCase() + game.entries.slice(1)} from the same group are kept apart in the first round where possible.</li>
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}
