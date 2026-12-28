import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BACKEND_ROOT = path.resolve(__dirname, '..', '..');

export function getBundledUploadDir() {
  return path.resolve(BACKEND_ROOT, 'uploads');
}

export function getUploadDir() {
  // Vercel serverless filesystem is read-only outside /tmp
  if (process.env.VERCEL && !process.env.UPLOAD_DIR) {
    return '/tmp/studio3d-uploads';
  }
  const configured = process.env.UPLOAD_DIR || './uploads';
  if (process.env.VERCEL && configured === './uploads') {
    return '/tmp/studio3d-uploads';
  }
  return path.isAbsolute(configured) ? configured : path.resolve(BACKEND_ROOT, configured);
}

export async function ensureUploadDir() {
  const dir = getUploadDir();
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export function getPublicBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) {
    return process.env.PUBLIC_BASE_URL.replace(/\/+$/, '');
  }
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.get('host');
  return `${protocol}://${host}`;
}

export function buildAssetUrl(req, storageKey) {
  const driver = (process.env.STORAGE_DRIVER || 'local').toLowerCase();
  if (driver === 's3' && process.env.AWS_S3_BUCKET && process.env.AWS_REGION) {
    return `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${storageKey}`;
  }
  return `${getPublicBaseUrl(req)}/uploads/${encodeURIComponent(storageKey)}`;
}

/**
 * Storage adapter abstraction so local disk uploads can be swapped for AWS S3
 * without changing route handlers or MongoDB document contracts.
 */
export async function removeStoredFile(storageKey) {
  const driver = (process.env.STORAGE_DRIVER || 'local').toLowerCase();
  if (driver === 's3') {
    throw new Error('S3 delete adapter not enabled in this local build. Configure @aws-sdk/client-s3 to use STORAGE_DRIVER=s3.');
  }

  const safeName = path.basename(storageKey);
  if (safeName !== storageKey || !safeName) {
    throw new Error('Invalid storage key');
  }

  const targetPath = path.join(getUploadDir(), safeName);
  try {
    await fs.unlink(targetPath);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return false;
    }
    throw err;
  }
}
