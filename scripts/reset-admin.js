// Sets the admin password back to ADMIN_PASSWORD from .env and signs out every device.
import { connect } from '../server/db.js';
import { hashPassword } from '../server/auth.js';

try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* environment already set */ }
const { MONGODB_URI, MONGODB_DB, ADMIN_USERNAME, ADMIN_PASSWORD } = process.env;
if (!ADMIN_USERNAME || !ADMIN_PASSWORD) throw new Error('Set ADMIN_USERNAME and ADMIN_PASSWORD in .env first.');
const db = await connect(MONGODB_URI, MONGODB_DB);
const username = ADMIN_USERNAME.toLowerCase();
await db.users.updateOne({ username }, { $set: { hash: await hashPassword(ADMIN_PASSWORD) }, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
await db.sessions.deleteMany({ username });
await db.client.close();
console.log(`Password for "${username}" reset from .env.`);
