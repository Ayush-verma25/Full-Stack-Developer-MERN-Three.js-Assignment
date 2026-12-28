import { Router } from 'express';
import {
  deleteModel,
  getModelById,
  listModels,
  uploadModel,
} from '../controllers/modelController.js';
import { uploadModelMiddleware } from '../middleware/upload.js';

const router = Router();

router.get('/', listModels);
router.post('/upload', uploadModelMiddleware.single('model'), uploadModel);
router.get('/:id', getModelById);
router.delete('/:id', deleteModel);

export default router;
