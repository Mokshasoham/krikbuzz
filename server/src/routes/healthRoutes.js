import { Router } from 'express';
import { getAiStatus, getHealth } from '../controllers/healthController.js';

const router = Router();
router.get('/health', getHealth);
router.get('/ai/status', getAiStatus);

export default router;
