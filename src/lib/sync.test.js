import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from './sync.js';
import { SECTIONS, emptyState, isSection, parseState } from './schema.js';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const add = (name) => (s) => (s.mlbb.teams.some((t) => t.name === name) ? s
  : { ...s, mlbb: { ...s.mlbb, nextId: s.mlbb.nextId + 1, teams: [...s.mlbb.teams, { id: `t${s.mlbb.nextId}`, name }] } });

function fakeServer() {
  const f = { versions: Object.fromEntries(SECTIONS.map((k) => [k, 1])), data: emptyState(), down: false, loseReply: false, signedIn: true, puts: 0 };
  const reply = (status, json) => ({ status, json: async () => structuredClone(json) });
  f.request = async (url, { method, body }) => {
    await sleep(2);
    if (f.down) throw new TypeError('offline');
    if (url.endsWith('/me')) return reply(200, { user: f.signedIn ? { username: 'a' } : null });
    if (url.endsWith('/login')) { f.signedIn = true; return reply(200, { user: { username: 'a' } }); }
    if (method === 'GET') return reply(200, { versions: f.versions, data: f.data });
    f.puts++;
    if (!f.signedIn) return reply(401, { error: 'x' });
    const { changes } = JSON.parse(body);
    for (const [k, c] of Object.entries(changes)) if (c.base !== f.versions[k]) return reply(409, { versions: f.versions, data: f.data });
    for (const [k, c] of Object.entries(changes)) if (!isSection(k, c.data)) return reply(400, { error: 'bad' });
    for (const [k, c] of Object.entries(changes)) { f.data[k] = c.data; f.versions[k]++; }
    if (f.loseReply) { f.loseReply = false; throw new TypeError('reply lost'); }
    return reply(200, { versions: Object.fromEntries(Object.keys(changes).map((k) => [k, f.versions[k]])) });
  };
  return f;
}
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const open = async (f, storage = memory()) => { const s = createStore({ request: f.request, storage, wait: 1, retry: 10 }); await s.boot(); return s; };
const names = (x) => x.mlbb.teams.map((t) => t.name).sort();

test('two devices editing at once both keep their changes', async () => {
  const f = fakeServer();
  const [a, b] = [await open(f), await open(f)];
  a.set(add('A')); b.set(add('B')); a.set(add('C'));
  await sleep(900);
  assert.deepEqual(names(f.data), ['A', 'B', 'C']);
  assert.equal(new Set(f.data.mlbb.teams.map((t) => t.id)).size, 3);
  assert.equal(a.get().status, 'saved');
});

test('edits made offline are sent when the connection returns', async () => {
  const f = fakeServer();
  const s = await open(f);
  f.down = true;
  s.set(add('A')); s.set(add('B'));
  await sleep(40);
  assert.equal(s.get().status, 'offline');
  assert.deepEqual(names(s.get().data), ['A', 'B']);
  f.down = false;
  await sleep(60);
  assert.deepEqual(names(f.data), ['A', 'B']);
  assert.equal(s.pending(), false);
});

test('a save whose reply was lost is not applied twice', async () => {
  const f = fakeServer();
  const s = await open(f);
  f.loseReply = true;
  s.set(add('A'));
  await sleep(300);
  assert.deepEqual(names(f.data), ['A']);
  assert.equal(s.pending(), false);
});

test('work survives an expired session and is sent after signing in again', async () => {
  const f = fakeServer();
  const s = await open(f);
  f.signedIn = false;
  s.set(add('A'));
  await sleep(40);
  assert.equal(s.get().status, 'signed-out');
  await s.login('a', 'b');
  await sleep(40);
  assert.deepEqual(names(f.data), ['A']);
});

test('unsent work is offered again after the page was closed', async () => {
  const f = fakeServer();
  const disk = memory();
  const first = await open(f, disk);
  f.down = true;
  first.set(add('A'));
  const saved = disk.getItem('nsc-esports-unsent');
  const disk2 = memory();
  disk2.setItem('nsc-esports-unsent', saved);
  f.down = false;
  const g = fakeServer();
  const second = await open(g, disk2);
  assert.equal(second.get().unsent, true);
  second.resolveUnsent(true);
  await sleep(40);
  assert.deepEqual(names(g.data), ['A']);
  assert.equal(disk2.getItem('nsc-esports-unsent'), null);
});

test('a refused change is rolled back with a message', async () => {
  const f = fakeServer();
  const s = await open(f);
  s.set((x) => ({ ...x, mlbb: { broken: true } }));
  await sleep(40);
  assert.deepEqual(s.get().data.mlbb.teams, []);
  assert.equal(s.get().message, 'bad');
});

test('visitors cannot edit', async () => {
  const f = fakeServer();
  f.signedIn = false;
  const s = await open(f);
  s.set(add('A'));
  await sleep(20);
  assert.deepEqual(s.get().data.mlbb.teams, []);
  assert.equal(f.puts, 0);
});

test('backups round-trip, and old ones without trophies still load', () => {
  const { trophies, ...old } = emptyState();
  assert.deepEqual(parseState(JSON.stringify(old)).trophies, trophies);
  assert.deepEqual(parseState(JSON.stringify({ ...emptyState(), rules: undefined })).rules, {});
  const rules = { mlbb: [{ title: 'Conduct', lines: ['Be on time.'] }] };
  assert.deepEqual(parseState(JSON.stringify({ ...emptyState(), rules })).rules, rules);
  assert.throws(() => parseState('{"hello":1}'));
});

test('hand-made schedules and maps are checked', () => {
  const teams = [{ id: 't1', name: 'A' }, { id: 't2', name: 'B' }];
  const save = (game, stage) => isSection(game, { nextId: 3, teams, stages: [stage] });
  const league = { kind: 'league', name: 'L', final: true, groups: [['t1', 't2']], size: 2, legs: 1, qualify: 1, bestOf: 3, points: { win: 3, draw: 1, loss: 0 }, results: {} };
  assert.ok(save('mlbb', league));
  assert.ok(save('mlbb', { ...league, moves: { '0|t1|t2': { round: 0, home: 't2' } } }));
  for (const moves of [null, [], { x: { round: 0, home: 't1' } }, { '0|t1|t2': { round: -1, home: 't1' } }, { '0|t1|t2': { round: 0, home: 't3' } }]) assert.ok(!save('mlbb', { ...league, moves }));
  const lobby = { kind: 'lobby', name: 'L', groups: [['t1', 't2']], size: 12, matches: 2, qualify: 1, placement: [1], killPoints: 1, results: {} };
  assert.ok(save('freefire', lobby));
  assert.ok(save('freefire', { ...lobby, maps: ['Bermuda', 'Solara'] }));
  for (const maps of [null, ['Bermuda'], ['Bermuda', ''], ['Bermuda', 3]]) assert.ok(!save('freefire', { ...lobby, maps }));
});
