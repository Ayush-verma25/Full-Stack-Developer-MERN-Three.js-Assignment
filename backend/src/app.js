import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { getDatabaseStatus } from './config/db.js';
import { getBundledUploadDir, getUploadDir } from './config/storage.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import modelRoutes from './routes/modelRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';

export function createApp({ beforeApiMiddleware = null } = {}) {
  const app = express();

  app.set('trust proxy', 1);

  const normalizeOrigin = (value) => value.trim().replace(/\/+$/, '');

  const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  app.use(
    helmet({
      // Allow browser WebGL/Three.js frontend on a different origin to fetch .glb/.gltf assets
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const isDev = process.env.NODE_ENV !== 'production';
  const localhostPattern = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

  const isOriginAllowed = (origin) => {
    if (!origin) return true;
    const clean = normalizeOrigin(origin);
    if (allowedOrigins.includes('*') || allowedOrigins.includes(clean)) return true;
    if (isDev && localhostPattern.test(clean)) return true;
    return allowedOrigins.some((pattern) => {
      if (!pattern.includes('*')) return false;
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      return new RegExp(`^${escaped}$`).test(clean);
    });
  };

  const corsMiddleware = cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      const err = new Error(`Origin ${origin} not allowed by CORS policy.`);
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.use(corsMiddleware);
  app.options('*', corsMiddleware);

  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  const staticOptions = {
    maxAge: '1h',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.glb')) {
        res.setHeader('Content-Type', 'model/gltf-binary');
      } else if (filePath.endsWith('.gltf')) {
        res.setHeader('Content-Type', 'model/gltf+json');
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  };

  // Serve writable uploads first, then fallback to bundled starter catalog GLBs (Vercel-safe)
  const uploadDir = getUploadDir();
  const bundledDir = getBundledUploadDir();
  app.use('/uploads', express.static(uploadDir, staticOptions));
  if (bundledDir !== uploadDir) {
    app.use('/uploads', express.static(bundledDir, staticOptions));
  }

  if (beforeApiMiddleware) {
    app.use('/api', beforeApiMiddleware);
  }

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      service: 'studio3d-backend',
      message: 'Studio3D MERN + Three.js API is running.',
      endpoints: {
        health: '/api/health',
        models: '/api/models',
        upload: 'POST /api/models/upload',
        settings: '/api/settings',
        uploads: '/uploads/:filename',
      },
    });
  });

  app.get('/api/health', (_req, res) => {
    const db = getDatabaseStatus();
    res.json({
      success: true,
      service: 'studio3d-backend',
      timestamp: new Date().toISOString(),
      storageDriver: (process.env.STORAGE_DRIVER || 'local').toLowerCase(),
      database: db,
    });
  });

  app.use('/api/models', modelRoutes);
  app.use('/api/settings', settingsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
