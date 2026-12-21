import { Router } from 'express';
import { changePassword, login, me, updateProfile } from '../controllers/authController';
import { authMiddleware } from '../middlewares/authMiddleware';

const router = Router();
router.post('/login', login);
router.get('/me', authMiddleware, me);
router.put('/password', authMiddleware, changePassword);
router.put('/profile', authMiddleware, updateProfile);

export default router;
