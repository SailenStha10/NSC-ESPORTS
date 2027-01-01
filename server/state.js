import { Router, json } from 'express';
import { SECTIONS, isSection } from '../src/lib/schema.js';
import { requireUser } from './auth.js';

class Conflict extends Error {}

export function stateRoutes(db, { publicView }) {
  const r = Router();
  const viewers = new Set();
  const canView = publicView ? (_req, _res, next) => next() : requireUser;

  const read = async () => {
    const docs = await db.sections.find({ _id: { $in: SECTIONS } }).toArray();
    return {
      versions: Object.fromEntries(docs.map((d) => [d._id, d.version])),
      data: Object.fromEntries(docs.map((d) => [d._id, d.data])),
    };
  };

  r.get('/state', canView, async (_req, res) => {
    res.set('Cache-Control', 'no-cache').json(await read());
  });

  /**
   * Body: { changes: { [section]: { base, data } } }. `base` is the version the change was made on.
   * Everything is saved, or nothing is; a stale base gets a 409 with the current state.
   */
  r.put('/state', requireUser, json({ limit: '12mb' }), async (req, res) => {
    const changes = req.body?.changes;
    const entries = changes && typeof changes === 'object' ? Object.entries(changes) : [];
    if (!entries.length) return res.status(400).json({ error: 'Nothing to save.' });
    for (const [name, c] of entries) {
      if (!SECTIONS.includes(name) || !Number.isInteger(c?.base) || !isSection(name, c.data)) {
        return res.status(400).json({ error: 'That change is not valid tournament data, so it was not saved.' });
      }
    }
    try {
      await db.client.withSession((s) => s.withTransaction(async () => {
        for (const [name, { base, data }] of entries) {
          const { matchedCount } = await db.sections.updateOne(
            { _id: name, version: base },
            { $set: { data, updatedAt: new Date(), updatedBy: req.user.username }, $inc: { version: 1 } },
            { session: s },
          );
          if (!matchedCount) throw new Conflict();
        }
      }));
    } catch (e) {
      if (e instanceof Conflict) return res.status(409).json(await read());
      throw e;
    }
    const versions = Object.fromEntries(entries.map(([name, { base }]) => [name, base + 1]));
    for (const v of viewers) v.write(`data: ${JSON.stringify(versions)}\n\n`);
    res.json({ versions });
  });

  // Tells open pages which sections changed. They then fetch the new state.
  r.get('/events', canView, (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
    viewers.add(res);
    const beat = setInterval(() => res.write(': beat\n\n'), 25000);
    req.on('close', () => { clearInterval(beat); viewers.delete(res); });
  });

  return r;
}
