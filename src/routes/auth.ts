import { Router } from 'express';
import { handleSignup, handleLogin, handleLogout, handleRefresh } from '../controllers/auth.controller';

const router = Router();

router.post('/signup', handleSignup);
router.post('/login', handleLogin);
router.post('/logout', handleLogout);
router.post('/refresh', handleRefresh);

export default router;
