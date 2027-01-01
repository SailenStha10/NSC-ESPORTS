// Pure tournament logic. Schedules are always derived from the draw, and only
// results are stored, so storage stays small even with very large entries.

export const DNP = 'dnp';

export function groupName(i) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  }
  return s;
}

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Split names pasted as lines, commas, semicolons or tabs; drops "1." numbering. */
export function parseNames(text) {
  return text
    .split(/[\n\r,;\t]+/)
    .map((s) => s.trim().replace(/^\d+[.)]\s+/, '').trim())
    .filter(Boolean);
}

export const nameKey = (s) => s.trim().toLowerCase();

/** Spread ids over just enough groups of at most `size`, sizes differing by at most one. */
export function splitGroups(ids, size) {
  const k = Math.max(1, Math.ceil(ids.length / size));
  const groups = Array.from({ length: k }, () => []);
  ids.forEach((id, i) => groups[i % k].push(id));
  return groups;
}

/* ---------- Head-to-head results ---------- */

/** result = { s: { [teamId]: score }, pen?: teamId } */
export function readResult(res, a, b) {
  if (!res || a == null || b == null) return null;
  const x = res.s?.[a];
  const y = res.s?.[b];
  if (x == null || y == null) return null;
  return { a: x, b: y, winner: x > y ? a : y > x ? b : res.pen === a || res.pen === b ? res.pen : null };
}

/** Every legal final score of a best-of-N series. BO2 may end 1-1. */
export function seriesScores(bestOf) {
  if (bestOf === 2) return [[2, 0], [1, 1], [0, 2]];
  const w = Math.ceil(bestOf / 2);
  const wins = Array.from({ length: w }, (_, l) => [w, l]);
  return [...wins, ...wins.map(([x, y]) => [y, x]).reverse()];
}

/* ---------- League / groups ---------- */

export const matchCount = (n, legs = 1) => ((n * (n - 1)) / 2) * legs;

/** `moves` holds changes to the automatic schedule: { [match key]: { round, home } }. */
export function leagueMatches(groups, legs, moves) {
  const out = [];
  groups.forEach((group, g) => {
    let ring = group.length % 2 ? [...group, null] : [...group];
    const n = ring.length;
    const first = [];
    for (let r = 0; r < n - 1; r++) {
      for (let i = 0; i < n / 2; i++) {
        let a = ring[i];
        let b = ring[n - 1 - i];
        if (a == null || b == null) continue;
        if (i === 0 ? r % 2 : i % 2) [a, b] = [b, a];
        first.push({ g, round: r, a, b });
      }
      ring = [ring[0], ring[n - 1], ...ring.slice(1, n - 1)];
    }
    for (let leg = 0; leg < legs; leg++) {
      for (const m of first) {
        // Keyed by the pair, so results survive when a late entry reshuffles rounds.
        const key = `${leg}|${[m.a, m.b].sort().join('|')}`;
        out.push(leg % 2
          ? { key, g, round: m.round + n - 1, a: m.b, b: m.a }
          : { key, g, round: m.round + leg * (n - 1), a: m.a, b: m.b });
      }
    }
  });
  if (!moves) return out;
  return out.map((m) => {
    const to = moves[m.key];
    if (!to) return m;
    return { ...m, round: to.round, ...(to.home === m.b && { a: m.b, b: m.a }) };
  }).sort((x, y) => x.g - y.g || x.round - y.round);
}

/** Reschedule a league. Rounds left empty are closed up, and only real differences are stored. */
export function reschedule(stage, moves) {
  const { moves: _, ...rest } = stage;
  const usual = new Map(leagueMatches(stage.groups, stage.legs).map((m) => [m.key, m]));
  const next = {};
  let last = null;
  let round = 0;
  for (const m of leagueMatches(stage.groups, stage.legs, moves)) {
    if (last?.g !== m.g) round = 0;
    else if (last.round !== m.round) round++;
    last = m;
    const was = usual.get(m.key);
    if (was.round !== round || was.a !== m.a) next[m.key] = { round, home: m.a };
  }
  return Object.keys(next).length ? { ...rest, moves: next } : rest;
}

/** After the groups change, a hand-made schedule only still fits the groups that stayed the same. */
function withGroups(stage, groups) {
  const { moves, ...rest } = stage;
  if (!moves) return { ...rest, groups };
  const same = new Set(stage.groups.map((g) => g.join('|')));
  const kept = leagueMatches(groups.filter((g) => same.has(g.join('|'))), stage.legs).filter((m) => moves[m.key]);
  return { ...rest, groups, ...(kept.length && { moves: Object.fromEntries(kept.map((m) => [m.key, moves[m.key]])) }) };
}

export function leagueTables(stage, matches) {
  const rows = new Map();
  const tables = stage.groups.map((group) =>
    group.map((id) => {
      const row = { id, p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, diff: 0, pts: 0 };
      rows.set(id, row);
      return row;
    }));
  for (const m of matches) {
    const r = readResult(stage.results[m.key], m.a, m.b);
    if (!r) continue;
    for (const [id, f, a] of [[m.a, r.a, r.b], [m.b, r.b, r.a]]) {
      const row = rows.get(id);
      row.p++;
      row.f += f;
      row.a += a;
      row.diff += f - a;
      const o = f > a ? 'win' : f < a ? 'loss' : 'draw';
      row[o[0]]++;
      row.pts += stage.points[o];
    }
  }
  tables.forEach((t) => t.sort(compareLeague));
  return tables;
}

export const compareLeague = (x, y) => y.pts - x.pts || y.diff - x.diff || y.f - x.f;

/* ---------- Free Fire lobbies ---------- */

export const lobbyKey = (lobby, match) => `${lobby}-${match}`;

/** results[lobby-match][teamId] = { place: number | 'dnp' | null, kills: number | null } */
export function lobbyTables(stage) {
  return stage.groups.map((group, g) => {
    const rows = group.map((id) => {
      const row = { id, p: 0, booyah: 0, place: 0, kills: 0, pts: 0, last: 999 };
      for (let m = 0; m < stage.matches; m++) {
        const e = stage.results[lobbyKey(g, m)]?.[id];
        if (!e || e.place == null || e.place === DNP) continue;
        row.p++;
        if (e.place === 1) row.booyah++;
        row.place += stage.placement[e.place - 1] ?? 0;
        row.kills += e.kills ?? 0;
        row.last = e.place;
      }
      row.pts = row.place + row.kills * stage.killPoints;
      return row;
    });
    return rows.sort(compareLobby);
  });
}

export const compareLobby = (x, y) =>
  y.pts - x.pts || y.booyah - x.booyah || y.kills - x.kills || x.last - y.last;

export const lobbyMatchDone = (stage, g, m) => {
  const r = stage.results[lobbyKey(g, m)];
  return !!r && stage.groups[g].every((id) => r[id]?.place != null);
};

/* ---------- Knockout ---------- */

/** Bracket position order, so that seeds 1 and 2 can only meet in the final. */
export function seedOrder(size) {
  let order = [1];
  while (order.length < size) {
    const sum = order.length * 2 + 1;
    order = order.flatMap((s) => [s, sum - s]);
  }
  return order;
}

/**
 * Place seeded ids in a bracket; the best seeds get the byes. When `groupOf` is
 * given, first-round pairs from the same group are separated where possible.
 */
export function buildSlots(seeds, groupOf) {
  let size = 2;
  while (size < seeds.length) size *= 2;
  const slots = seedOrder(size).map((s) => seeds[s - 1] ?? null);
  if (groupOf) {
    const clash = (a, b) => a != null && b != null && groupOf(a) === groupOf(b);
    for (let i = 0; i < size; i += 2) {
      if (!clash(slots[i], slots[i + 1])) continue;
      for (let j = 0; j < size; j += 2) {
        if (j === i || slots[j + 1] == null) continue;
        if (clash(slots[i], slots[j + 1]) || clash(slots[j], slots[i + 1])) continue;
        [slots[i + 1], slots[j + 1]] = [slots[j + 1], slots[i + 1]];
        break;
      }
    }
  }
  return slots;
}

export function knockoutRounds(stage) {
  const { slots, results } = stage;
  const play = (key, a, b) => {
    const r = readResult(results[key], a, b);
    const winner = r?.winner ?? null;
    return { key, a, b, winner, loser: winner == null ? null : winner === a ? b : a };
  };
  const rounds = [[]];
  for (let i = 0; i < slots.length; i += 2) {
    const [a, b] = [slots[i], slots[i + 1]];
    if (a == null || b == null) {
      rounds[0].push({ key: `0-${i / 2}`, a, b, bye: true, winner: a ?? b, loser: null });
    } else rounds[0].push(play(`0-${i / 2}`, a, b));
  }
  while (rounds.at(-1).length > 1) {
    const prev = rounds.at(-1);
    const r = rounds.length;
    const next = [];
    for (let i = 0; i < prev.length; i += 2) {
      next.push(play(`${r}-${i / 2}`, prev[i].winner, prev[i + 1].winner));
    }
    rounds.push(next);
  }
  let third = null;
  if (stage.third && slots.filter((s) => s != null).length >= 4) {
    const semis = rounds.at(-2);
    third = play('third', semis[0].loser, semis[1].loser);
  }
  return { rounds, third };
}

export function roundName(matchesInRound) {
  if (matchesInRound === 1) return 'Final';
  if (matchesInRound === 2) return 'Semi-finals';
  if (matchesInRound === 4) return 'Quarter-finals';
  return `Round of ${matchesInRound * 2}`;
}

/* ---------- Stage status ---------- */

/** One summary for every stage type: progress, tables, champion, qualifiers. */
export function summarize(stage) {
  if (stage.kind === 'knockout') {
    const ko = knockoutRounds(stage);
    const all = [...ko.rounds.flat().filter((m) => !m.bye), ...(ko.third ? [ko.third] : [])];
    return {
      ...ko,
      total: all.length,
      done: all.filter((m) => m.winner != null).length,
      final: true,
      champion: ko.rounds.at(-1)[0].winner,
    };
  }
  let total;
  let done = 0;
  let tables;
  let matches = null;
  let compare;
  if (stage.kind === 'lobby') {
    total = stage.groups.length * stage.matches;
    stage.groups.forEach((_, g) => {
      for (let m = 0; m < stage.matches; m++) if (lobbyMatchDone(stage, g, m)) done++;
    });
    tables = lobbyTables(stage);
    compare = compareLobby;
  } else {
    matches = leagueMatches(stage.groups, stage.legs, stage.moves);
    total = matches.length;
    done = matches.filter((m) => readResult(stage.results[m.key], m.a, m.b)).length;
    tables = leagueTables(stage, matches);
    compare = compareLeague;
  }
  const final = stage.kind === 'lobby' ? stage.groups.length === 1 : stage.final;
  const complete = total > 0 && done === total;
  const cut = final ? 1 : stage.qualify;
  return {
    total,
    done,
    tables,
    matches,
    final,
    cut,
    champion: final && complete ? tables[0][0].id : null,
    // Groups where the last qualifying place could not be separated on merit.
    tiedCuts: tables.flatMap((t, g) =>
      done && t[cut] && compare(t[cut - 1], t[cut]) === 0 && t[cut].p > 0 ? [g] : []),
  };
}

/** Winners of every group first, then all runners-up, and so on. */
export function qualifiers(tables, cut) {
  const out = [];
  for (let pos = 0; pos < cut; pos++) {
    tables.forEach((t, g) => t[pos] && out.push({ id: t[pos].id, g }));
  }
  return out;
}

/** Slot late entries into an existing group stage. Nobody already drawn loses a result. */
export function addLateEntries(stage, ids) {
  const groups = stage.groups.map((g) => [...g]);
  const fresh = !Object.keys(stage.results).length;
  const smallest = () => groups.reduce((x, y) => (y.length < x.length ? y : x));
  const largest = () => groups.reduce((x, y) => (y.length > x.length ? y : x));
  const need = Math.ceil((groups.flat().length + ids.length) / stage.size);
  const opened = fresh && !stage.final && need > groups.length;
  if (opened) while (groups.length < need) groups.push([]);
  for (const id of ids) {
    // A lobby has a hard cap; a round-robin group can simply grow.
    if (stage.kind === 'lobby' && smallest().length >= stage.size) groups.push([id]);
    else smallest().push(id);
  }
  // A new group is filled from the fullest ones, so groups arranged by hand stay mostly as they were.
  if (opened) while (largest().length - smallest().length > 1) smallest().push(largest().pop());
  return withGroups(stage, groups);
}

/**
 * Rearrange a group stage. `draft` lists { from, ids }: the group's old position (null if new)
 * and who is in it now. Empty groups are dropped, and so are results that no longer apply.
 */
export function regroup(stage, draft) {
  const kept = draft.filter((g) => g.ids.length);
  const groups = kept.map((g) => [...g.ids]);
  const results = {};
  if (stage.kind === 'lobby') {
    kept.forEach(({ from, ids }, g) => {
      for (let m = 0; from != null && m < stage.matches; m++) {
        const old = stage.results[lobbyKey(from, m)] ?? {};
        const mine = Object.entries(old).filter(([id]) => ids.includes(id));
        if (mine.length) results[lobbyKey(g, m)] = Object.fromEntries(mine);
      }
    });
  } else {
    for (const { key } of leagueMatches(groups, stage.legs)) if (stage.results[key]) results[key] = stage.results[key];
  }
  return { ...withGroups(stage, groups), results };
}

/** Change a lobby stage's match list. `rows` lists { from, map }: the old match number (null if new) and its map. */
export function rematch(stage, rows) {
  const results = {};
  rows.forEach(({ from }, m) => {
    stage.groups.forEach((_, g) => {
      const old = from != null && stage.results[lobbyKey(g, from)];
      if (old) results[lobbyKey(g, m)] = old;
    });
  });
  return { ...stage, matches: rows.length, maps: rows.map((r) => r.map), results };
}

/** Change a bracket's first round. Results follow a pair that still meets in the same round. */
export function rebracket(stage, slots) {
  const list = ({ rounds, third }) => [...rounds, third ? [third] : []];
  const pair = (r, m) => `${r}|${[m.a, m.b].sort().join('|')}`;
  const old = new Map();
  list(knockoutRounds(stage)).forEach((round, r) => round.forEach((m) => {
    const res = stage.results[m.key];
    if (res?.s && m.a && m.b && m.a in res.s && m.b in res.s) old.set(pair(r, m), res);
  }));
  const next = { ...stage, slots, results: {} };
  // Round by round, because each round's pairs depend on the results before it.
  for (let r = 0; r <= Math.log2(slots.length); r++) {
    for (const m of list(knockoutRounds(next))[r]) {
      const res = m.a && m.b && old.get(pair(r, m));
      if (res) next.results[m.key] = res;
    }
  }
  return next;
}

/** How many entered results are in `before` but not in `after`. */
export function lostResults(before, after) {
  const count = (s) => (s.kind === 'lobby'
    ? Object.values(s.results).flatMap((r) => Object.values(r)).filter((e) => e.place != null || e.kills != null).length
    : Object.keys(s.results).length);
  return count(before) - count(after);
}

/* ---------- Across stages: podium, fixtures, careers ---------- */

export function podium(stage) {
  const s = summarize(stage);
  if (!s.champion) return null;
  if (stage.kind === 'knockout') return { first: s.champion, second: s.rounds.at(-1)[0].loser, third: s.third?.winner ?? null };
  const [a, b, c] = s.tables[0];
  return { first: a.id, second: b?.id ?? null, third: c?.id ?? null };
}

/** Every head-to-head fixture with both sides known. `r` is null until played. `at` opens it on the tie sheet. */
export function fixtures(stages) {
  const out = [];
  stages.forEach((stage, index) => {
    const add = (m, label, at) => {
      const r = readResult(stage.results[m.key], m.a, m.b);
      // A level knockout score is not finished until somebody wins the shoot-out.
      const played = r && (stage.kind !== 'knockout' || r.winner);
      out.push({ key: `${index}:${m.key}`, stage: index, label, at, a: m.a, b: m.b, r: played ? r : null });
    };
    if (stage.kind === 'league') {
      for (const m of leagueMatches(stage.groups, stage.legs, stage.moves)) {
        add(m, `${stage.groups.length > 1 ? `Group ${groupName(m.g)}, ` : ''}Round ${m.round + 1}`, `${m.g}`);
      }
    } else if (stage.kind === 'knockout') {
      const { rounds, third } = knockoutRounds(stage);
      rounds.forEach((round, r) => round.forEach((m, i) => {
        if (!m.bye && m.a && m.b) add(m, roundName(round.length), `${r}-${i}`);
      }));
      if (third?.a && third.b) add(third, 'Third place', 'third');
    }
  });
  return out;
}

/** Every squad's line in every lobby match. `e` is null until a place is set. */
export function lobbyLines(stages) {
  const out = [];
  stages.forEach((stage, index) => {
    if (stage.kind !== 'lobby') return;
    stage.groups.forEach((group, g) => {
      for (let m = 0; m < stage.matches; m++) {
        const res = stage.results[lobbyKey(g, m)] ?? {};
        for (const id of group) {
          const x = res[id]?.place != null ? res[id] : null;
          const pts = x && x.place !== DNP ? (stage.placement[x.place - 1] ?? 0) + (x.kills ?? 0) * stage.killPoints : 0;
          out.push({
            key: `${index}:${g}-${m}`, stage: index, at: `${g}-${m}`, id, pts,
            label: `${stage.groups.length > 1 ? `Lobby ${groupName(g)}, ` : ''}Match ${m + 1}`,
            e: x && { place: x.place, kills: x.kills ?? 0 },
          });
        }
      }
    });
  });
  return out;
}

/** Totals per entry over the whole tournament, knockouts included. */
export function careers(stages) {
  const all = new Map();
  const get = (id) => {
    if (!all.has(id)) all.set(id, { id, p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, margin: 0, booyah: 0, kills: 0, bestKills: 0, pts: 0 });
    return all.get(id);
  };
  for (const { a, b, r } of fixtures(stages)) {
    if (!r) continue;
    for (const [id, f, ag] of [[a, r.a, r.b], [b, r.b, r.a]]) {
      const c = get(id);
      c.p++;
      c.f += f;
      c.a += ag;
      c[r.winner == null ? 'd' : r.winner === id ? 'w' : 'l']++;
      c.margin = Math.max(c.margin, f - ag);
    }
  }
  for (const { id, e, pts } of lobbyLines(stages)) {
    if (!e || e.place === DNP) continue;
    const c = get(id);
    c.p++;
    c.pts += pts;
    c.kills += e.kills;
    c.bestKills = Math.max(c.bestKills, e.kills);
    if (e.place === 1) c.booyah++;
  }
  return all;
}

/** The next few things to play in a stage: { title, label, at }, given a name lookup. */
export function upNext(stages, names, limit) {
  const index = stages.length - 1;
  const stage = stages[index];
  if (!stage) return [];
  if (stage.kind === 'lobby') {
    const out = [];
    for (let m = 0; m < stage.matches; m++) {
      stage.groups.forEach((group, g) => {
        if (out.length < limit && !lobbyMatchDone(stage, g, m)) {
          out.push({ title: stage.groups.length > 1 ? `Lobby ${groupName(g)}` : stage.name, label: `Match ${m + 1}, ${group.length} squads`, at: `${g}-${m}` });
        }
      });
    }
    return out;
  }
  return fixtures([stage]).filter((x) => !x.r).slice(0, limit)
    .map((x) => ({ title: `${names.get(x.a)} vs ${names.get(x.b)}`, label: x.label, at: x.at }));
}
