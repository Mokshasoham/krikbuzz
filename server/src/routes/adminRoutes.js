import { Router } from 'express';
import { deleteChat, listPredictions, overview } from '../controllers/adminController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireRole('admin'));

router.get('/overview', overview);
router.get('/predictions', listPredictions);
router.delete('/chat/:messageId', deleteChat);

export default router;
