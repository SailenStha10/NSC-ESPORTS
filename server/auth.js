import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router, json } from 'express';
import { rateLimit } from 'express-rate-limit';

const COOKIE = 'nsc_session';
const WEEK = 7 * 24 * 60 * 60 * 1000;
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = promisify(scrypt);

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}:${(await derive(password, salt, 64, COST)).toString('base64')}`;
}

export async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':').map((s) => Buffer.from(s, 'base64'));
  return timingSafeEqual(await derive(password, salt, 64, COST), hash);
}

/** Create the first admin from the environment. Never touches an account that already exists. */
export async function seedAdmin(db, username, password) {
  if (await db.users.findOne({})) return false;
  if (!username || !password) throw new Error('There is no admin yet. Set ADMIN_USERNAME and ADMIN_PASSWORD in .env.');
  await db.users.insertOne({ username: username.toLowerCase(), hash: await hashPassword(password), createdAt: new Date() });
  return true;
}

// Only a hash of the token is stored, so a leaked database cannot be used to sign in.
const tokenId = (token) => createHash('sha256').update(token).digest('hex');

function readCookie(req) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === COOKIE && v) return v;
  }
  return null;
}

/** Puts the signed-in user, if any, on req.user. */
export const session = (db) => async (req, _res, next) => {
  const token = readCookie(req);
  if (token) {
    const s = await db.sessions.findOne({ _id: tokenId(token), expires: { $gt: new Date() } });
    if (s) { req.user = { username: s.username }; req.sessionId = s._id; }
  }
  next();
};

export const requireUser = (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'Please sign in.' }));

/** Stops other websites from sending requests with the admin's cookie. */
export function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const site = req.headers['sec-fetch-site'];
  const { origin, host } = req.headers;
  let ok = true;
  if (site) ok = site === 'same-origin' || site === 'none';
  else if (origin) ok = URL.canParse(origin) && new URL(origin).host === host;
  return ok ? next() : res.status(403).json({ error: 'Request blocked: it came from another website.' });
}

export function authRoutes(db, { maxAttempts = 20 } = {}) {
  const r = Router();
  r.use(json({ limit: '10kb' }));
  // Counts failures only. Roomy enough for a whole campus sharing one address.
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: maxAttempts, skipSuccessfulRequests: true, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many failed attempts. Wait 15 minutes and try again.' },
  });
  const decoy = hashPassword('nobody');
  const text = (x) => (typeof x === 'string' && x.length <= 200 ? x : '');

  const start = async (req, res, username) => {
    const token = randomBytes(32).toString('base64url');
    await db.sessions.insertOne({ _id: tokenId(token), username, createdAt: new Date(), expires: new Date(Date.now() + WEEK) });
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: req.secure, maxAge: WEEK, path: '/' });
  };

  r.get('/me', (req, res) => res.json({ user: req.user ?? null }));

  r.post('/login', limiter, async (req, res) => {
    const username = text(req.body?.username).trim().toLowerCase();
    const user = await db.users.findOne({ username });
    // Always do the slow check, so timing does not reveal which usernames exist.
    const ok = await checkPassword(text(req.body?.password), user?.hash ?? await decoy);
    if (!user || !ok) return res.status(401).json({ error: 'Wrong username or password.' });
    await start(req, res, username);
    res.json({ user: { username } });
  });

  r.post('/logout', async (req, res) => {
    if (req.sessionId) await db.sessions.deleteOne({ _id: req.sessionId });
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ user: null });
  });

  r.post('/password', requireUser, limiter, async (req, res) => {
    const next = text(req.body?.next);
    if (next.length < 10) return res.status(400).json({ error: 'Use at least 10 characters for the new password.' });
    const user = await db.users.findOne({ username: req.user.username });
    if (!user || !await checkPassword(text(req.body?.current), user.hash)) return res.status(403).json({ error: 'The current password is wrong.' });
    await db.users.updateOne({ _id: user._id }, { $set: { hash: await hashPassword(next) } });
    // Sign out every device, then sign this one back in.
    await db.sessions.deleteMany({ username: user.username });
    await start(req, res, user.username);
    res.json({ ok: true });
  });

  return r;
}
