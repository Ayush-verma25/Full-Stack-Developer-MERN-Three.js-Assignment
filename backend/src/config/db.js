import mongoose from 'mongoose';

let memoryServer = null;
const cached = (globalThis.__studio3dDbCache ||= {
  promise: null,
  mode: null,
  uri: null,
});

export async function connectDatabase() {
  // Reuse active connection across serverless warm invocations (e.g. Vercel)
  if (mongoose.connection.readyState === 1) {
    return { mode: cached.mode || 'external', uri: cached.uri };
  }

  if (cached.promise) {
    return cached.promise;
  }

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/studio3d_viewer';
  const allowMemoryFallback = process.env.ALLOW_MEMORY_MONGO === 'true';

  mongoose.set('strictQuery', true);

  cached.promise = (async () => {
    try {
      await mongoose.connect(uri, {
        dbName: process.env.MONGODB_DB_NAME || 'studio3d_viewer',
        serverSelectionTimeoutMS: allowMemoryFallback ? 3000 : 10000,
        maxPoolSize: 10,
      });
      console.log(`[db] Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}`);
      cached.mode = 'external';
      cached.uri = uri;
      return { mode: 'external', uri };
    } catch (err) {
      cached.promise = null;
      if (!allowMemoryFallback) {
        throw err;
      }

      console.warn(`[db] Primary MongoDB unreachable (${err.message}). Starting mongodb-memory-server...`);
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create({
        instance: { dbName: 'studio3d_viewer' },
      });
      const memUri = memoryServer.getUri();
      await mongoose.connect(memUri);
      console.log(`[db] Connected to in-memory MongoDB: ${memUri}`);
      cached.mode = 'memory';
      cached.uri = memUri;
      return { mode: 'memory', uri: memUri };
    }
  })();

  return cached.promise;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  cached.promise = null;
  cached.mode = null;
  cached.uri = null;
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    state: states[mongoose.connection.readyState] || 'unknown',
    readyState: mongoose.connection.readyState,
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
    inMemory: Boolean(memoryServer),
  };
}
