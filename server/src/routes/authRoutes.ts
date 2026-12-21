import { Router } from 'express';
import { changePassword, login, lookupCnpjPublic, me, registerTrial, updateProfile } from '../controllers/authController';
import { authMiddleware } from '../middlewares/authMiddleware';

const router = Router();
router.post('/login', login);
router.get('/cnpj/:cnpj', lookupCnpjPublic);
router.post('/register-trial', registerTrial);
router.get('/me', authMiddleware, me);
router.put('/password', authMiddleware, changePassword);
router.put('/profile', authMiddleware, updateProfile);

export default router;
