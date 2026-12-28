import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { getBundledUploadDir } from '../config/storage.js';
import { ModelAsset } from '../models/ModelAsset.js';
import { ViewerSetting } from '../models/ViewerSetting.js';

const SEEDED_MODELS = [
  {
    name: 'Nordic Lounge Chair',
    originalFilename: 'nordic-lounge-chair.glb',
    storageKey: 'nordic-lounge-chair.glb',
    category: 'Seating',
    format: 'glb',
    description: 'Sculpted American walnut frame with oatmeal bouclé upholstery, terracotta lumbar cushion, and brushed brass ferrules.',
    isSeeded: true,
    defaultHotspots: [
      {
        id: 'hs-chair-fabric',
        title: 'Oatmeal Bouclé Upholstery',
        description: 'High-rub 85,000 Martindale woven bouclé fabric treated with stain-guard finish for residential and hospitality use.',
        tag: 'Material',
        position: { x: 0.14, y: 0.51, z: 0.25 },
      },
      {
        id: 'hs-chair-frame',
        title: 'Solid American Walnut Frame',
        description: 'CNC-shaped and hand-oiled kiln-dried walnut joinery finished in low-VOC matte natural oil.',
        tag: 'Craft',
        position: { x: 0.43, y: 0.63, z: 0.16 },
      },
      {
        id: 'hs-chair-ferrule',
        title: 'Brushed Brass Ferrules',
        description: 'Precision-turned solid brass leg caps with felt glide pads to protect hardwood and stone flooring.',
        tag: 'Hardware',
        position: { x: -0.40, y: 0.04, z: 0.36 },
      },
    ],
  },
  {
    name: 'Arc Pendant Floor Lamp',
    originalFilename: 'arc-floor-lamp.glb',
    storageKey: 'arc-floor-lamp.glb',
    category: 'Lighting',
    format: 'glb',
    description: 'Sweeping satin brass cantilever arm anchored in a Nero Marquina marble plinth with spun charcoal dome shade.',
    isSeeded: true,
    defaultHotspots: [
      {
        id: 'hs-lamp-shade',
        title: 'Spun Aluminum Dome Shade',
        description: 'Matte charcoal powder-coated exterior paired with warm reflective interior to minimize glare.',
        tag: 'Optics',
        position: { x: 0.62, y: 1.33, z: 0.20 },
      },
      {
        id: 'hs-lamp-arm',
        title: 'Cantilevered Brass Arc',
        description: 'Seamless bent tubular satin brass arm lacquered to resist oxidation in humid interiors.',
        tag: 'Material',
        position: { x: -0.05, y: 1.66, z: 0.02 },
      },
      {
        id: 'hs-lamp-base',
        title: 'Nero Marquina Plinth',
        description: '18 kg solid honed marble counterweight cylinder for effortless stability across wide spans.',
        tag: 'Base',
        position: { x: -0.35, y: 0.06, z: 0.22 },
      },
    ],
  },
  {
    name: 'Fluted Pedestal Coffee Table',
    originalFilename: 'pedestal-coffee-table.glb',
    storageKey: 'pedestal-coffee-table.glb',
    category: 'Tables',
    format: 'glb',
    description: 'Beveled honed travertine tabletop resting on an architectural 24-flute white oak column with aged bronze rings.',
    isSeeded: true,
    defaultHotspots: [
      {
        id: 'hs-table-top',
        title: 'Honed Travertine Top',
        description: 'Knife-edge beveled Italian travertine slab sealed against coffee, wine, and daily UV exposure.',
        tag: 'Surface',
        position: { x: 0.36, y: 0.72, z: 0.30 },
      },
      {
        id: 'hs-table-column',
        title: '24-Flute White Oak Column',
        description: 'Steam-bent ribbed veneer stave construction showcasing tactile architectural shadow play.',
        tag: 'Joinery',
        position: { x: 0.0, y: 0.34, z: 0.39 },
      },
    ],
  },
];

export async function seedCatalog({ silent = false } = {}) {
  const uploadDir = getBundledUploadDir();

  for (const item of SEEDED_MODELS) {
    const filePath = path.join(uploadDir, item.storageKey);
    let sizeBytes = 1024;
    try {
      const stat = await fs.stat(filePath);
      sizeBytes = stat.size;
    } catch {
      if (!silent) {
        console.warn(`[seed] File missing in uploads/: ${item.storageKey}. Run "npm run generate:models" first.`);
      }
      continue;
    }

    await ModelAsset.findOneAndUpdate(
      { storageKey: item.storageKey },
      {
        $set: {
          ...item,
          sizeBytes,
          mimeType: 'model/gltf-binary',
          storageDriver: 'local',
          relativePath: `/uploads/${item.storageKey}`,
          fileUrl: `/uploads/${item.storageKey}`,
        },
      },
      { upsert: true, new: true }
    );
  }

  const existingPresets = await ViewerSetting.countDocuments();
  if (existingPresets === 0) {
    const chair = await ModelAsset.findOne({ storageKey: 'nordic-lounge-chair.glb' });
    if (chair) {
      await ViewerSetting.insertMany([
        {
          name: 'Gallery Alabaster Showcase',
          modelId: chair._id,
          modelName: chair.name,
          modelUrl: `/uploads/${chair.storageKey}`,
          backgroundColor: '#f0eee9',
          wireframeMode: false,
          showGrid: true,
          showHotspots: true,
          autoRotate: false,
          hdriPreset: 'studio',
          lighting: { ambientIntensity: 0.65, directionalIntensity: 1.85, exposure: 1.05 },
          materialOverride: {
            preset: 'original',
            colorTint: '#ffffff',
            useTint: false,
            roughness: 0.55,
            metalness: 0.08,
            targetMesh: '__all__',
          },
          hotspots: chair.defaultHotspots,
        },
        {
          name: 'Architectural Wireframe Audit',
          modelId: chair._id,
          modelName: chair.name,
          modelUrl: `/uploads/${chair.storageKey}`,
          backgroundColor: '#17191d',
          wireframeMode: true,
          showGrid: true,
          showHotspots: false,
          autoRotate: true,
          hdriPreset: 'none',
          lighting: { ambientIntensity: 0.9, directionalIntensity: 1.2, exposure: 1.0 },
          materialOverride: {
            preset: 'original',
            colorTint: '#ffffff',
            useTint: false,
            roughness: 0.5,
            metalness: 0.1,
            targetMesh: '__all__',
          },
          hotspots: [],
        },
      ]);
    }
  }

  if (!silent) {
    console.log('[seed] Catalog models and default viewer presets synced.');
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  (async () => {
    await connectDatabase();
    await seedCatalog({ silent: false });
    await disconnectDatabase();
  })().catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  });
}
