import mongoose from 'mongoose';

let memoryServer = null;

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/studio3d_viewer';
  const allowMemoryFallback = process.env.ALLOW_MEMORY_MONGO === 'true';

  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: allowMemoryFallback ? 3000 : 10000,
    });
    console.log(`[db] Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}`);
    return { mode: 'external', uri };
  } catch (err) {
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
    return { mode: 'memory', uri: memUri };
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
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
