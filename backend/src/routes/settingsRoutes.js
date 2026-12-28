import { Router } from 'express';
import {
  createSetting,
  deleteSetting,
  getSettingById,
  listSettings,
  updateSetting,
} from '../controllers/settingsController.js';

const router = Router();

router.get('/', listSettings);
router.post('/', createSetting);
router.get('/:id', getSettingById);
router.put('/:id', updateSetting);
router.delete('/:id', deleteSetting);

export default router;
