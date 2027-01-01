import { MongoClient } from 'mongodb';
import { SECTIONS, emptyState } from '../src/lib/schema.js';

/** Connect, then make sure the indexes and the four starting documents exist. */
export async function connect(uri, name) {
  if (!uri) throw new Error('MONGODB_URI is missing. Copy .env.example to .env and fill it in.');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 15000, ignoreUndefined: true });
  await client.connect();
  const db = client.db(name || 'nsc_esports');
  const c = { users: db.collection('users'), sessions: db.collection('sessions'), sections: db.collection('sections') };
  await c.users.createIndex({ username: 1 }, { unique: true });
  // MongoDB removes sessions by itself once they expire.
  await c.sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  const empty = emptyState();
  await c.sections.bulkWrite(SECTIONS.map((id) => ({
    updateOne: { filter: { _id: id }, update: { $setOnInsert: { version: 1, data: empty[id], updatedAt: new Date() } }, upsert: true },
  })));
  return { client, db, ...c };
}
