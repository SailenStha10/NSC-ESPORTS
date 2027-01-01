// Runs against MONGODB_URI, in a throwaway database that is dropped afterwards.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from './db.js';
import { checkPassword, hashPassword, seedAdmin } from './auth.js';
import { createApp } from './app.js';

try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* environment already set */ }

let db; let servers; let url; let privateUrl; let strictUrl;
const listen = (app) => new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
const at = (s) => `http://localhost:${s.address().port}`;
const PASS = 'correct#horse 1';

before(async () => {
  db = await connect(process.env.MONGODB_URI, `nsc_test_${Date.now()}`);
  await seedAdmin(db, 'Admin', PASS);
  servers = [await listen(createApp(db)), await listen(createApp(db, { publicView: false })), await listen(createApp(db, { maxAttempts: 3 }))];
  [url, privateUrl, strictUrl] = servers.map(at);
});
after(async () => {
  servers?.forEach((s) => { s.close(); s.closeAllConnections(); });
  if (db) { await db.db.dropDatabase(); await db.client.close(); }
});

const send = (method, path, body, { cookie, base = url, headers } = {}) => fetch(base + path, {
  method, headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }), ...headers }, body: body && JSON.stringify(body),
});
const login = async (password = PASS, username = 'admin') => {
  const res = await send('POST', '/api/auth/login', { username, password });
  return { res, cookie: res.headers.get('set-cookie')?.split(';')[0] };
};
const state = async () => (await send('GET', '/api/state')).json();
const teams = (...names) => ({ nextId: names.length + 1, teams: names.map((name, i) => ({ id: `t${i + 1}`, name })), stages: [] });

test('passwords are salted and verified', async () => {
  const [a, b] = [await hashPassword('x#1'), await hashPassword('x#1')];
  assert.notEqual(a, b);
  assert.ok(await checkPassword('x#1', a));
  assert.ok(!await checkPassword('x', a));
});

test('seeding never replaces an existing admin', async () => {
  assert.equal(await seedAdmin(db, 'other', 'other-password'), false);
  assert.equal(await db.users.countDocuments(), 1);
  assert.ok(!JSON.stringify(await db.users.findOne({})).includes(PASS));
});

test('login accepts only the right credentials, and sets a protected cookie', async () => {
  for (const [p, u] of [['nope', 'admin'], [PASS, 'ghost'], ['', ''], [{ $ne: null }, { $ne: null }]]) {
    const { res, cookie } = await login(p, u);
    assert.equal(res.status, 401);
    assert.equal(cookie, undefined);
  }
  const { res, cookie } = await login();
  assert.equal(res.status, 200);
  assert.match(res.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(res.headers.get('set-cookie'), /SameSite=Strict/i);
  assert.equal((await (await send('GET', '/api/auth/me', null, { cookie })).json()).user.username, 'admin');
  assert.equal(await db.sessions.findOne({ _id: cookie.split('=')[1] }), null, 'raw token must not be stored');
});

test('logout ends the session on the server', async () => {
  const { cookie } = await login();
  await send('POST', '/api/auth/logout', {}, { cookie });
  assert.equal((await (await send('GET', '/api/auth/me', null, { cookie })).json()).user, null);
});

test('an expired session is refused', async () => {
  const { cookie } = await login();
  await db.sessions.updateMany({}, { $set: { expires: new Date(Date.now() - 1000) } });
  assert.equal((await send('PUT', '/api/state', { changes: {} }, { cookie })).status, 401);
});

test('anyone can read, only the admin can write', async () => {
  const s = await state();
  const body = { changes: { mlbb: { base: s.versions.mlbb, data: teams('A') } } };
  assert.equal((await send('PUT', '/api/state', body)).status, 401);
  assert.equal((await send('PUT', '/api/state', body, { cookie: 'nsc_session=forged' })).status, 401);
  const { cookie } = await login();
  assert.equal((await send('PUT', '/api/state', body, { cookie })).status, 200);
  assert.equal((await state()).data.mlbb.teams[0].name, 'A');
});

test('private mode hides data from visitors', async () => {
  assert.equal((await send('GET', '/api/state', null, { base: privateUrl })).status, 401);
  assert.equal((await send('GET', '/api/events', null, { base: privateUrl })).status, 401);
});

test('requests from other websites are blocked', async () => {
  const { cookie } = await login();
  for (const headers of [{ origin: 'https://evil.example' }, { 'sec-fetch-site': 'cross-site' }]) {
    assert.equal((await send('POST', '/api/auth/logout', {}, { cookie, headers })).status, 403);
  }
});

test('a stale write gets a 409 and changes nothing, not even the other sections', async () => {
  const { cookie } = await login();
  const s = await state();
  const first = { changes: { efootball: { base: s.versions.efootball, data: teams('First') } } };
  assert.equal((await send('PUT', '/api/state', first, { cookie })).status, 200);
  const res = await send('PUT', '/api/state', { changes: {
    freefire: { base: s.versions.freefire, data: teams('Should not be saved') },
    efootball: { base: s.versions.efootball, data: teams('Second') },
  } }, { cookie });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).data.efootball.teams[0].name, 'First');
  assert.equal((await state()).data.freefire.teams.length, 0);
});

test('of ten simultaneous writes on one version, exactly one wins', async () => {
  const { cookie } = await login();
  const { versions } = await state();
  const codes = await Promise.all(Array.from({ length: 10 }, async (_, i) => (
    await send('PUT', '/api/state', { changes: { mlbb: { base: versions.mlbb, data: teams(`W${i}`) } } }, { cookie })).status));
  assert.equal(codes.filter((c) => c === 200).length, 1);
  assert.equal(codes.filter((c) => c === 409).length, 9);
});

test('malformed data is rejected', async () => {
  const { cookie } = await login();
  const base = (await state()).versions.freefire;
  const t = teams('A', 'B');
  const lobby = { kind: 'lobby', name: 'L', groups: [['t1', 't2']], size: 12, matches: 1, qualify: 1, placement: [1], killPoints: 1, results: {} };
  const bad = [
    null, {}, { ...t, extra: 1 }, { ...t, nextId: 1 },
    { ...t, teams: [{ id: 't1', name: '' }] },
    { ...t, stages: [{ ...lobby, groups: [['t1', 't9']] }] },
    { ...t, stages: [{ ...lobby, results: { $where: {} } }] },
    { ...t, stages: [{ ...lobby, results: { '0-0': { t1: { place: 1, kills: -4 } } } }] },
    { ...t, stages: [{ ...lobby, kind: 'league' }] },
  ];
  for (const data of bad) assert.equal((await send('PUT', '/api/state', { changes: { freefire: { base, data } } }, { cookie })).status, 400, JSON.stringify(data));
  assert.equal((await send('PUT', '/api/state', { changes: { users: { base: 1, data: {} } } }, { cookie })).status, 400);
  assert.equal((await send('PUT', '/api/state', { changes: { freefire: { base, data: { ...t, stages: [lobby] } } } }, { cookie })).status, 200);
});

test('the rule book is saved by the admin only, and checked', async () => {
  const { cookie } = await login();
  const base = (await state()).versions.rules;
  const put = (data, opts) => send('PUT', '/api/state', { changes: { rules: { base, data } } }, opts);
  const good = { mlbb: [{ title: 'Conduct', lines: ['Be on time.'] }] };
  assert.equal((await put(good)).status, 401);
  for (const data of [null, [], { chess: good.mlbb }, { mlbb: [] }, { mlbb: [{ title: '', lines: [] }] }, { mlbb: [{ title: 'A', lines: [1] }] }, { mlbb: [{ title: 'A', lines: ['x'.repeat(501)] }] }, { mlbb: [{ title: 'A', lines: [], html: 'x' }] }]) {
    assert.equal((await put(data, { cookie })).status, 400, JSON.stringify(data));
  }
  assert.equal((await put(good, { cookie })).status, 200);
  assert.deepEqual((await state()).data.rules, good);
});

test('open pages are told about a change', async () => {
  const { cookie } = await login();
  const res = await send('GET', '/api/events');
  const reader = res.body.getReader();
  await reader.read();
  const { versions } = await state();
  await send('PUT', '/api/state', { changes: { trophies: { base: versions.trophies, data: [] } } }, { cookie });
  const text = new TextDecoder().decode((await reader.read()).value);
  assert.deepEqual(JSON.parse(text.slice(6)), { trophies: versions.trophies + 1 });
  await reader.cancel();
});

test('changing the password signs out other devices', async () => {
  const [a, b] = [await login(), await login()];
  const change = (body) => send('POST', '/api/auth/password', body, { cookie: a.cookie });
  assert.equal((await change({ current: PASS, next: 'short' })).status, 400);
  assert.equal((await change({ current: 'wrong', next: 'a-new-password' })).status, 403);
  const ok = await change({ current: PASS, next: 'a-new-password' });
  assert.equal(ok.status, 200);
  assert.equal((await (await send('GET', '/api/auth/me', null, { cookie: b.cookie })).json()).user, null);
  assert.equal((await (await send('GET', '/api/auth/me', null, { cookie: ok.headers.get('set-cookie').split(';')[0] })).json()).user.username, 'admin');
  assert.equal((await login()).res.status, 401);
  assert.equal((await login('a-new-password')).res.status, 200);
});

test('repeated wrong passwords are throttled', async () => {
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await send('POST', '/api/auth/login', { username: 'admin', password: 'bad' }, { base: strictUrl })).status);
  assert.deepEqual(codes, [401, 401, 401, 429, 429]);
});
