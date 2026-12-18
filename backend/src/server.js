import http from 'node:http';
import app, { corsOrigin } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import Settings from './models/Settings.js';
import { initSockets } from './sockets/index.js';

async function start() {
  await connectDB();
  await Settings.get(); // ensure defaults exist
  const server = http.createServer(app);
  initSockets(server, corsOrigin);
  server.listen(env.port, () => console.log(`Sahayog Auto API on :${env.port}${env.apiPrefix} (${env.nodeEnv})`));
}

start().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
