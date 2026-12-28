import path from 'node:path';
import { ModelAsset } from '../models/ModelAsset.js';
import { buildAssetUrl, removeStoredFile } from '../config/storage.js';

function serializeModel(req, doc) {
  const json = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  if (json.storageKey) {
    json.fileUrl = buildAssetUrl(req, json.storageKey);
  }
  return json;
}

export async function listModels(req, res, next) {
  try {
    const models = await ModelAsset.find().sort({ isSeeded: -1, createdAt: -1 });
    res.json({
      success: true,
      count: models.length,
      data: models.map((m) => serializeModel(req, m)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getModelById(req, res, next) {
  try {
    const model = await ModelAsset.findById(req.params.id);
    if (!model) {
      return res.status(404).json({ success: false, error: 'Model not found.' });
    }
    res.json({ success: true, data: serializeModel(req, model) });
  } catch (err) {
    next(err);
  }
}

export async function uploadModel(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded. Attach a .glb or .gltf file under form field "model".',
      });
    }

    const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');
    const format = ext === 'gltf' ? 'gltf' : 'glb';
    const rawName = (req.body?.name || path.basename(req.file.originalname, path.extname(req.file.originalname)))
      .toString()
      .trim()
      .slice(0, 140);

    const displayName = rawName || 'Uploaded 3D Model';
    const storageKey = req.file.filename;
    const relativePath = `/uploads/${storageKey}`;
    const fileUrl = buildAssetUrl(req, storageKey);
    const mimeType = format === 'gltf' ? 'model/gltf+json' : 'model/gltf-binary';

    const asset = await ModelAsset.create({
      name: displayName,
      originalFilename: req.file.originalname,
      storageKey,
      storageDriver: (process.env.STORAGE_DRIVER || 'local').toLowerCase() === 's3' ? 's3' : 'local',
      fileUrl,
      relativePath,
      mimeType,
      format,
      sizeBytes: req.file.size,
      category: (req.body?.category || 'Custom Upload').toString().trim().slice(0, 60),
      description: (req.body?.description || '').toString().trim().slice(0, 500),
      isSeeded: false,
    });

    const serialized = serializeModel(req, asset);
    res.status(201).json({
      success: true,
      message: '3D model uploaded successfully.',
      fileUrl: serialized.fileUrl,
      data: serialized,
    });
  } catch (err) {
    if (req.file?.filename) {
      await removeStoredFile(req.file.filename).catch(() => {});
    }
    next(err);
  }
}

export async function deleteModel(req, res, next) {
  try {
    const model = await ModelAsset.findById(req.params.id);
    if (!model) {
      return res.status(404).json({ success: false, error: 'Model not found.' });
    }

    if (model.isSeeded) {
      return res.status(403).json({
        success: false,
        error: 'Seeded catalog models cannot be deleted.',
      });
    }

    await removeStoredFile(model.storageKey);
    await model.deleteOne();

    res.json({
      success: true,
      message: 'Model deleted successfully.',
      deletedId: req.params.id,
    });
  } catch (err) {
    next(err);
  }
}
