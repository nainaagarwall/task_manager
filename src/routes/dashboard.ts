import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { handleGetDashboard } from '../controllers/dashboard.controller';

const router = Router();

router.get('/dashboard', requireAuth, handleGetDashboard);

export default router;
