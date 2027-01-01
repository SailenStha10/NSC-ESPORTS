import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import { authRoutes, sameOrigin, session } from './auth.js';
import { stateRoutes } from './state.js';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));

export function createApp(db, { publicView = true, trustProxy, maxAttempts } = {}) {
  const app = express();
  if (trustProxy) app.set('trust proxy', Number(trustProxy) || 1);
  app.use(helmet({
    // The site also has to work over plain http on a college network.
    strictTransportSecurity: false,
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null, fontSrc: ["'self'", 'data:'], styleSrc: ["'self'", "'unsafe-inline'"] } },
  }));
  app.use(compression({ filter: (req, res) => !req.path.endsWith('/events') && compression.filter(req, res) }));

  app.get('/api/health', async (_req, res) => {
    try { await db.db.command({ ping: 1 }); res.json({ ok: true }); } catch { res.status(503).json({ ok: false }); }
  });
  app.use('/api', sameOrigin, session(db));
  app.use('/api/auth', authRoutes(db, { maxAttempts }));
  app.use('/api', stateRoutes(db, { publicView }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

  if (existsSync(DIST)) app.use(express.static(DIST, { setHeaders: (res, path) => { if (path.includes('/assets/')) res.set('Cache-Control', 'public, max-age=31536000, immutable'); } }));

  app.use((err, _req, res, _next) => {
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);
    if (res.headersSent) return res.end();
    res.status(status).json({ error: status === 413 ? 'That is too much data to save at once.' : status === 500 ? 'Something went wrong on the server. Try again.' : 'The request could not be read.' });
  });
  return app;
}
