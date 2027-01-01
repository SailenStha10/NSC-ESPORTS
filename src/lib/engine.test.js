import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './engine.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `t${i + 1}`);

test('group names run past Z', () => {
  assert.deepEqual([0, 25, 26, 51, 52, 702].map(E.groupName), ['A', 'Z', 'AA', 'AZ', 'BA', 'AAA']);
});

test('names parse from mixed separators', () => {
  assert.deepEqual(E.parseNames('1. Alpha\n2) Bravo, Charlie;\n\n 100 Thieves '), ['Alpha', 'Bravo', 'Charlie', '100 Thieves']);
});

test('round robin: each pair once, nobody twice in a round', () => {
  for (let n = 2; n <= 15; n++) {
    for (const legs of [1, 2]) {
      const ms = E.leagueMatches([ids(n)], legs);
      assert.equal(ms.length, E.matchCount(n, legs));
      assert.equal(new Set(ms.map((m) => m.key)).size, ms.length);
      const seen = new Set();
      for (const m of ms) for (const t of [m.a, m.b]) {
        assert.ok(!seen.has(`${m.round}:${t}`));
        seen.add(`${m.round}:${t}`);
      }
    }
  }
});

test('knockout works for every entry count and yields one champion', () => {
  for (const n of [...Array(70).keys()].slice(2).concat(1000)) {
    const stage = { kind: 'knockout', slots: E.buildSlots(ids(n)), results: {}, third: true };
    assert.equal(stage.slots.filter(Boolean).length, n);
    let s = E.summarize(stage);
    assert.equal(s.total, n - 1 + (n >= 4 ? 1 : 0));
    assert.ok(s.rounds[0].every((m) => m.a || m.b), 'no empty first-round match');
    for (let guard = 0; s.done < s.total && guard < 20; guard++) {
      for (const m of [...s.rounds.flat(), s.third]) {
        if (m && m.a && m.b && !m.winner) {
          const aBetter = +m.a.slice(1) < +m.b.slice(1);
          stage.results[m.key] = { s: { [m.a]: aBetter ? 2 : 0, [m.b]: aBetter ? 0 : 2 } };
        }
      }
      s = E.summarize(stage);
    }
    assert.equal(s.done, s.total);
    assert.equal(s.champion, 't1');
    if (n >= 2) assert.equal(s.rounds.at(-1)[0].loser, 't2');
  }
});

test('changing an earlier winner drops the stale later result', () => {
  const stage = { kind: 'knockout', slots: ['a', 'b', 'c', 'd'], third: false, results: {
    '0-0': { s: { a: 1, b: 0 } }, '0-1': { s: { c: 1, d: 0 } }, '1-0': { s: { a: 2, c: 0 } } } };
  assert.equal(E.summarize(stage).champion, 'a');
  stage.results['0-0'] = { s: { a: 0, b: 1 } };
  assert.equal(E.summarize(stage).champion, null);
});

test('level knockout score needs a shoot-out winner', () => {
  assert.equal(E.readResult({ s: { a: 1, b: 1 } }, 'a', 'b').winner, null);
  assert.equal(E.readResult({ s: { a: 1, b: 1 }, pen: 'b' }, 'a', 'b').winner, 'b');
});

test('group qualifiers avoid their own group in round one', () => {
  for (let g = 2; g <= 20; g++) for (let q = 1; q <= 3; q++) {
    const tables = Array.from({ length: g }, (_, i) => ids(4).map((t) => ({ id: `${i}:${t}` })));
    const slots = E.buildSlots(E.qualifiers(tables, q).map((x) => x.id), (id) => id.split(':')[0]);
    assert.equal(new Set(slots.filter(Boolean)).size, g * q);
    for (let i = 0; i < slots.length; i += 2) {
      if (slots[i] && slots[i + 1]) assert.notEqual(slots[i].split(':')[0], slots[i + 1].split(':')[0], `g${g} q${q}`);
    }
  }
});

test('league points, difference and order', () => {
  const stage = { kind: 'league', groups: [['a', 'b', 'c']], legs: 1, final: true, points: { win: 3, draw: 1, loss: 0 }, results: {
    '0|a|b': { s: { a: 2, b: 2 } }, '0|a|c': { s: { a: 1, c: 0 } }, '0|b|c': { s: { b: 4, c: 0 } } } };
  const s = E.summarize(stage);
  assert.deepEqual(s.tables[0].map((r) => [r.id, r.pts, r.diff]), [['b', 4, 4], ['a', 4, 1], ['c', 0, -5]]);
  assert.equal(s.champion, 'b');
});

test('Free Fire scoring, tiebreak on Booyahs, DNP counts as finished', () => {
  const stage = { kind: 'lobby', groups: [['a', 'b', 'c']], matches: 1, size: 12, placement: [12, 9, 8], killPoints: 1, results: {
    '0-0': { a: { place: 2, kills: 5 }, b: { place: 1, kills: 2 }, c: { place: 'dnp', kills: null } } } };
  const s = E.summarize(stage);
  assert.deepEqual(s.tables[0].map((r) => [r.id, r.pts]), [['b', 14], ['a', 14], ['c', 0]]);
  assert.equal(s.champion, 'b');
});

test('groups are balanced and never exceed the cap', () => {
  for (let n = 1; n <= 200; n++) {
    const sizes = E.splitGroups(ids(n), 12).map((g) => g.length);
    assert.ok(Math.max(...sizes) <= 12 && Math.max(...sizes) - Math.min(...sizes) <= 1);
  }
});

test('late entries keep existing groups once results exist', () => {
  const stage = { kind: 'lobby', size: 2, groups: [['a', 'b'], ['c']], results: { '0-0': {} } };
  assert.deepEqual(E.addLateEntries(stage, ['d', 'e']).groups, [['a', 'b'], ['c', 'd'], ['e']]);
});

test('late entries open a new group without reshuffling, and a league stays one group', () => {
  const stage = { kind: 'league', size: 3, legs: 1, groups: [['a', 'b', 'c'], ['d', 'e']], results: {} };
  assert.deepEqual(E.addLateEntries(stage, ['f']).groups, [['a', 'b', 'c'], ['d', 'e', 'f']]);
  assert.deepEqual(E.addLateEntries(stage, ['f', 'g']).groups.map((g) => g.length).sort(), [2, 2, 3]);
  assert.deepEqual(E.addLateEntries({ ...stage, final: true, groups: [['a', 'b', 'c']] }, ['d']).groups, [['a', 'b', 'c', 'd']]);
});

test('regrouping a league keeps results of pairs still together', () => {
  const r = (x, y) => ({ s: { [x]: 1, [y]: 0 } });
  const stage = { kind: 'league', size: 3, legs: 1, groups: [['a', 'b', 'c'], ['d', 'e', 'f']], results: { '0|a|b': r('a', 'b'), '0|a|c': r('a', 'c'), '0|d|e': r('d', 'e') } };
  const out = E.regroup(stage, [{ from: 0, ids: ['a', 'b', 'f'] }, { from: 1, ids: ['d', 'e', 'c'] }]);
  assert.deepEqual(Object.keys(out.results).sort(), ['0|a|b', '0|d|e']);
  assert.equal(E.lostResults(stage, out), 1);
  assert.equal(Object.keys(stage.results).length, 3, 'the original is untouched');
});

test('regrouping lobbies moves results with their lobby and drops those of squads that left', () => {
  const p = (place) => ({ place, kills: 2 });
  const stage = { kind: 'lobby', size: 3, matches: 2, groups: [['a', 'b'], ['c', 'd'], ['e', 'f']], results: { '0-0': { a: p(1), b: p(2) }, '2-1': { e: p(1), f: p(2) } } };
  // Lobby B is emptied, so lobby C becomes B; b leaves the draw and a new lobby opens.
  const out = E.regroup(stage, [{ from: 0, ids: ['a', 'c'] }, { from: 1, ids: [] }, { from: 2, ids: ['e', 'f'] }, { from: null, ids: ['d', 'g'] }]);
  assert.deepEqual(out.groups, [['a', 'c'], ['e', 'f'], ['d', 'g']]);
  assert.deepEqual(out.results, { '0-0': { a: p(1) }, '1-1': { e: p(1), f: p(2) } });
  assert.equal(E.lostResults(stage, out), 1);
});

test('series scores are legal', () => {
  assert.deepEqual(E.seriesScores(3), [[2, 0], [2, 1], [1, 2], [0, 2]]);
  assert.deepEqual(E.seriesScores(1), [[1, 0], [0, 1]]);
});

test('careers and podium cover groups, knockouts and shoot-outs', () => {
  const league = { kind: 'league', name: 'G', groups: [['a', 'b'], ['c', 'd']], legs: 1, results: { '0|a|b': { s: { a: 3, b: 0 } } } };
  const ko = { kind: 'knockout', name: 'K', slots: ['a', 'b', 'c', 'd'], third: true, results: {
    '0-0': { s: { a: 1, b: 1 }, pen: 'a' }, '0-1': { s: { c: 2, d: 0 } }, '1-0': { s: { a: 0, c: 1 } }, third: { s: { b: 2, d: 1 } } } };
  assert.deepEqual(E.podium(ko), { first: 'c', second: 'a', third: 'b' });
  const a = E.careers([league, ko]).get('a');
  assert.deepEqual([a.p, a.w, a.d, a.l, a.f, a.a, a.margin], [3, 2, 0, 1, 4, 2, 3]);
});

test('an undecided shoot-out is still to play', () => {
  const ko = { kind: 'knockout', slots: ['a', 'b'], results: { '0-0': { s: { a: 1, b: 1 } } } };
  assert.equal(E.fixtures([ko])[0].r, null);
  assert.equal(E.upNext([ko], new Map([['a', 'A'], ['b', 'B']]), 5)[0].title, 'A vs B');
});

test('lobby careers ignore DNP', () => {
  const st = { kind: 'lobby', name: 'L', groups: [['a', 'b']], matches: 2, placement: [12, 9], killPoints: 1, results: {
    '0-0': { a: { place: 1, kills: 4 }, b: { place: 'dnp', kills: null } } } };
  const c = E.careers([st]);
  assert.deepEqual([c.get('a').pts, c.get('a').booyah, c.has('b')], [16, 1, false]);
  assert.deepEqual(E.upNext([st], new Map(), 5).map((x) => x.at), ['0-1']);
});

test('a rescheduled league keeps every match, closes empty rounds and stores only differences', () => {
  const stage = { kind: 'league', size: 4, legs: 1, groups: [ids(4), ['t5', 't6', 't7']], results: {}, final: false, qualify: 1, points: { win: 3, draw: 1, loss: 0 } };
  const usual = E.leagueMatches(stage.groups, 1);
  assert.equal(E.reschedule(stage, {}).moves, undefined);
  // Empty the first round of group A into its second, and swap the sides of one match.
  const first = usual.filter((m) => m.g === 0 && m.round === 0);
  const out = E.reschedule(stage, Object.fromEntries(first.map((m, i) => [m.key, { round: 1, home: i ? m.a : m.b }])));
  const now = E.summarize(out).matches;
  assert.deepEqual(now.map((m) => m.key).sort(), usual.map((m) => m.key).sort());
  assert.deepEqual([...new Set(now.filter((m) => m.g === 0).map((m) => m.round))], [0, 1]);
  assert.equal(now.find((m) => m.key === first[0].key).a, first[0].b);
  assert.ok(Object.keys(out.moves).every((k) => now.find((m) => m.key === k).g === 0));
  // Putting everything back leaves nothing stored.
  assert.equal(E.reschedule(out, Object.fromEntries(usual.map((m) => [m.key, { round: m.round, home: m.a }]))).moves, undefined);
  // A changed group returns to the automatic schedule, an unchanged one keeps its own.
  assert.equal(E.regroup(out, [{ from: 0, ids: ids(3) }, { from: 1, ids: ['t5', 't6', 't7', 't4'] }]).moves, undefined);
  assert.deepEqual(E.addLateEntries({ ...out, results: { x: 1 } }, ['t8']).moves, out.moves);
});

test('editing a bracket keeps results of pairs that still meet, and everything that follows from them', () => {
  const r = (x, y) => ({ s: { [x]: 2, [y]: 0 } });
  const stage = { kind: 'knockout', third: true, slots: ids(8), results: {
    '0-0': r('t1', 't2'), '0-1': r('t3', 't4'), '0-2': r('t5', 't6'), '0-3': r('t7', 't8'), '1-0': r('t1', 't3'), '1-1': r('t5', 't7'), '2-0': r('t1', 't5'), third: r('t3', 't7') } };
  assert.deepEqual(E.rebracket(stage, stage.slots).results, stage.results);
  // Swapping the two halves moves every result along.
  const swapped = E.rebracket(stage, ['t5', 't6', 't7', 't8', 't1', 't2', 't3', 't4']);
  assert.equal(E.summarize(swapped).champion, 't1');
  assert.equal(E.lostResults(stage, swapped), 0);
  // t8 leaves and t9 comes in for t2: two first-round results and everything built on t1 go.
  const out = E.rebracket(stage, ['t1', 't9', 't3', 't4', 't5', 't6', 't7', null]);
  assert.deepEqual(Object.keys(out.results).sort(), ['0-1', '0-2', '1-1']);
  assert.equal(Object.keys(stage.results).length, 8, 'the original is untouched');
});

test('removing a lobby match moves later results up', () => {
  const p = { a: { place: 1, kills: 2 }, b: { place: 2, kills: 0 } };
  const stage = { kind: 'lobby', matches: 3, groups: [['a', 'b']], results: { '0-0': p, '0-2': p } };
  const out = E.rematch(stage, [{ from: 1, map: 'X' }, { from: 2, map: 'Y' }, { from: null, map: 'Z' }]);
  assert.deepEqual([out.matches, out.maps, Object.keys(out.results)], [3, ['X', 'Y', 'Z'], ['0-1']]);
  assert.equal(E.lostResults(stage, out), 2);
});
