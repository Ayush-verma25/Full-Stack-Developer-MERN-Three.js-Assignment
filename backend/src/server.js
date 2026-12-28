import 'dotenv/config';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { ensureUploadDir } from './config/storage.js';
import { seedCatalog } from './scripts/seed.js';

const PORT = Number(process.env.PORT || 5000);

async function start() {
  await ensureUploadDir();
  const dbInfo = await connectDatabase();

  // Always ensure starter catalog models exist in fresh/memory databases
  await seedCatalog({ silent: dbInfo.mode === 'external' });

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`[server] Studio3D API listening on http://localhost:${PORT}`);
    console.log(`[server] Uploads served from http://localhost:${PORT}/uploads`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[server] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
