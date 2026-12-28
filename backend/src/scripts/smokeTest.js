import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { getUploadDir } from '../config/storage.js';
import { seedCatalog } from './seed.js';

async function runSmokeTest() {
  process.env.ALLOW_MEMORY_MONGO = process.env.ALLOW_MEMORY_MONGO || 'true';
  await connectDatabase();
  await seedCatalog({ silent: true });

  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    if (!health.success || health.database.state !== 'connected') {
      throw new Error(`Health check failed: ${JSON.stringify(health)}`);
    }
    console.log('✓ GET /api/health', health.database.state, health.database.inMemory ? '(in-memory)' : '(external)');

    // 2. List seeded models
    const modelsRes = await fetch(`${base}/api/models`).then((r) => r.json());
    if (!modelsRes.success || modelsRes.count < 3) {
      throw new Error(`Expected >= 3 seeded models, got ${modelsRes.count}`);
    }
    console.log(`✓ GET /api/models (${modelsRes.count} models)`);

    // 3. Static GLB serving check
    const firstModelUrl = modelsRes.data[0].fileUrl;
    const glbRes = await fetch(firstModelUrl);
    const glbBuf = Buffer.from(await glbRes.arrayBuffer());
    if (glbRes.status !== 200 || glbBuf.toString('ascii', 0, 4) !== 'glTF') {
      throw new Error(`Static GLB fetch failed or invalid magic header at ${firstModelUrl}`);
    }
    console.log(`✓ GET ${firstModelUrl} (${glbBuf.length} bytes, valid glTF binary)`);

    // 4. Upload GLB model
    const samplePath = path.join(getUploadDir(), 'pedestal-coffee-table.glb');
    const sampleBytes = await fs.readFile(samplePath);
    const form = new FormData();
    form.append('model', new Blob([sampleBytes], { type: 'model/gltf-binary' }), 'smoke-test-table.glb');
    form.append('name', 'Smoke Test Table');
    form.append('category', 'QA');

    const uploadRes = await fetch(`${base}/api/models/upload`, { method: 'POST', body: form });
    const uploadJson = await uploadRes.json();
    if (uploadRes.status !== 201 || !uploadJson.fileUrl) {
      throw new Error(`Upload failed: ${JSON.stringify(uploadJson)}`);
    }
    console.log(`✓ POST /api/models/upload -> ${uploadJson.fileUrl}`);

    // 5. Save viewer settings
    const saveRes = await fetch(`${base}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Smoke Test Preset',
        modelUrl: uploadJson.fileUrl,
        modelName: 'Smoke Test Table',
        backgroundColor: '#212529',
        wireframeMode: true,
        hdriPreset: 'showroom',
        materialOverride: { preset: 'brass', colorTint: '#d4af37', useTint: true, roughness: 0.25, metalness: 0.9, targetMesh: '__all__' },
      }),
    });
    const saveJson = await saveRes.json();
    if (saveRes.status !== 201 || !saveJson.data?.timestamp) {
      throw new Error(`Save settings failed: ${JSON.stringify(saveJson)}`);
    }
    console.log(`✓ POST /api/settings -> id=${saveJson.data.id}`);

    // 6. Fetch viewer settings
    const listSettings = await fetch(`${base}/api/settings`).then((r) => r.json());
    if (!listSettings.data.some((s) => s.id === saveJson.data.id)) {
      throw new Error('Saved setting not found in GET /api/settings');
    }
    console.log(`✓ GET /api/settings (${listSettings.count} presets)`);

    // 7. Reject invalid extension upload
    const badForm = new FormData();
    badForm.append('model', new Blob(['hello'], { type: 'text/plain' }), 'evil.txt');
    const badRes = await fetch(`${base}/api/models/upload`, { method: 'POST', body: badForm });
    if (badRes.status !== 400) {
      throw new Error(`Expected 400 for .txt upload, got ${badRes.status}`);
    }
    console.log('✓ Invalid extension properly rejected (400)');

    // 8. Clean up uploaded model & test setting
    await fetch(`${base}/api/settings/${saveJson.data.id}`, { method: 'DELETE' });
    await fetch(`${base}/api/models/${uploadJson.data.id}`, { method: 'DELETE' });
    console.log('✓ Cleanup DELETE settings & uploaded model');
    console.log('\nALL BACKEND SMOKE TESTS PASSED');
  } finally {
    server.close();
    await disconnectDatabase();
  }
}

runSmokeTest().catch((err) => {
  console.error('SMOKE TEST FAILED:', err);
  process.exit(1);
});
