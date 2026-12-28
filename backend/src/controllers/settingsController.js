import { z } from 'zod';
import { ViewerSetting } from '../models/ViewerSetting.js';

const hexColorSchema = z.string().regex(/^#([0-9a-fA-F]{6})$/, 'Must be a 6-digit hex color like #f0eee9');

const vector3Schema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});

const hotspotSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(80),
  description: z.string().max(360).optional().default(''),
  tag: z.string().max(32).optional().default('Detail'),
  position: vector3Schema,
});

const saveSettingsSchema = z.object({
  name: z.string().trim().min(1).max(100).optional().default('Untitled Preset'),
  modelId: z.string().nullable().optional(),
  modelName: z.string().max(140).optional().default(''),
  modelUrl: z.string().max(600).optional().default(''),
  backgroundColor: hexColorSchema.optional().default('#f0eee9'),
  wireframeMode: z.boolean().optional().default(false),
  showGrid: z.boolean().optional().default(true),
  showHotspots: z.boolean().optional().default(true),
  autoRotate: z.boolean().optional().default(false),
  hdriPreset: z.enum(['studio', 'showroom', 'daylight', 'gallery', 'none']).optional().default('studio'),
  lighting: z
    .object({
      ambientIntensity: z.number().min(0).max(3).default(0.65),
      directionalIntensity: z.number().min(0).max(5).default(1.85),
      exposure: z.number().min(0.2).max(2.5).default(1.05),
    })
    .optional(),
  materialOverride: z
    .object({
      preset: z
        .enum(['original', 'oak', 'walnut', 'brass', 'velvet', 'ceramic', 'boucle', 'glass'])
        .default('original'),
      colorTint: hexColorSchema.default('#ffffff'),
      useTint: z.boolean().default(false),
      roughness: z.number().min(0).max(1).default(0.55),
      metalness: z.number().min(0).max(1).default(0.08),
      targetMesh: z.string().max(140).default('__all__'),
    })
    .optional(),
  cameraPosition: vector3Schema.optional(),
  cameraTarget: vector3Schema.optional(),
  hotspots: z.array(hotspotSchema).max(50).optional().default([]),
});

export async function listSettings(req, res, next) {
  try {
    const filter = {};
    if (req.query.modelUrl && typeof req.query.modelUrl === 'string') {
      filter.modelUrl = req.query.modelUrl;
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const settings = await ViewerSetting.find(filter)
      .sort({ savedAt: -1, createdAt: -1 })
      .limit(limit);

    res.json({
      success: true,
      count: settings.length,
      data: settings.map((s) => s.toJSON()),
    });
  } catch (err) {
    next(err);
  }
}

export async function getSettingById(req, res, next) {
  try {
    const setting = await ViewerSetting.findById(req.params.id);
    if (!setting) {
      return res.status(404).json({ success: false, error: 'Viewer setting preset not found.' });
    }
    res.json({ success: true, data: setting.toJSON() });
  } catch (err) {
    next(err);
  }
}

export async function createSetting(req, res, next) {
  try {
    const parsed = saveSettingsSchema.parse(req.body || {});
    const payload = {
      ...parsed,
      modelId: parsed.modelId || null,
      savedAt: new Date(),
    };

    const setting = await ViewerSetting.create(payload);
    res.status(201).json({
      success: true,
      message: 'Viewer settings saved to MongoDB.',
      data: setting.toJSON(),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSetting(req, res, next) {
  try {
    const parsed = saveSettingsSchema.partial().parse(req.body || {});
    const updated = await ViewerSetting.findByIdAndUpdate(
      req.params.id,
      { $set: { ...parsed, savedAt: new Date() } },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, error: 'Viewer setting preset not found.' });
    }

    res.json({
      success: true,
      message: 'Viewer settings updated.',
      data: updated.toJSON(),
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteSetting(req, res, next) {
  try {
    const deleted = await ViewerSetting.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Viewer setting preset not found.' });
    }
    res.json({
      success: true,
      message: 'Viewer settings preset deleted.',
      deletedId: req.params.id,
    });
  } catch (err) {
    next(err);
  }
}
