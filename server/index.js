import { connect } from './db.js';
import { seedAdmin } from './auth.js';
import { createApp } from './app.js';

try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* hosts set the environment themselves */ }
const { MONGODB_URI, MONGODB_DB, ADMIN_USERNAME, ADMIN_PASSWORD, PUBLIC_VIEW, TRUST_PROXY } = process.env;
const PORT = Number(process.env.PORT) || 4000;

try {
  const db = await connect(MONGODB_URI, MONGODB_DB);
  if (await seedAdmin(db, ADMIN_USERNAME, ADMIN_PASSWORD)) console.log(`Created the admin account "${ADMIN_USERNAME}".`);
  const server = createApp(db, { publicView: PUBLIC_VIEW !== 'false', trustProxy: TRUST_PROXY })
    .listen(PORT, (err) => {
      if (err) { console.error(`Could not start on port ${PORT}: ${err.message}`); process.exit(1); }
      console.log(`NSC Esports server ready on http://localhost:${PORT}`);
    });
  const stop = async () => {
    server.close();
    server.closeAllConnections();
    await db.client.close();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
} catch (e) {
  console.error(`The server could not start: ${e.message}`);
  if (e.name === 'MongoServerSelectionError') console.error('Check the internet connection, and that this IP address is allowed under Network Access in MongoDB Atlas.');
  process.exit(1);
}
