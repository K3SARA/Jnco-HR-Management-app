import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { migrate, pool } from './db';
import { api, errorHandler } from './routes';
import { APP_TIMEZONE } from './time';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 3001;

async function main() {
  await migrate();

  const app = express();
  app.set('trust proxy', 1); // Railway sits behind a proxy; needed for the real client IP.
  app.disable('x-powered-by');
  app.use(express.json({ limit: '200kb' }));

  app.use('/api', api);
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });
  app.use('/api', errorHandler);

  // Serve the built React app (npm run build) and fall back to index.html for client routes.
  if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    app.use(express.static(DIST_DIR, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    console.warn('[server] dist/ not found — run "npm run build" to serve the web app from this server.');
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] Listening on port ${PORT} (timezone ${APP_TIMEZONE})`);
  });

  const shutdown = () => {
    console.log('[server] Shutting down...');
    server.close(() => {
      void pool.end().then(() => process.exit(0));
    });
    // SSE connections keep the server open; force exit after a grace period.
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('[server] Failed to start:', err);
  process.exit(1);
});
