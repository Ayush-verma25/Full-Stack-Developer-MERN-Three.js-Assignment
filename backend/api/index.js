import 'dotenv/config';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { ensureUploadDir } from '../src/config/storage.js';
import { seedCatalog } from '../src/scripts/seed.js';

let initPromise = null;

async function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await ensureUploadDir();
      await connectDatabase();
      await seedCatalog({ silent: true });
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

const app = createApp({
  beforeApiMiddleware: async (_req, _res, next) => {
    try {
      await ensureInitialized();
      next();
    } catch (err) {
      next(err);
    }
  },
});

export default app;
