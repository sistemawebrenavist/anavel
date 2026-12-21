import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware';
import { listNotifications, markAllRead } from '../controllers/notificationController';

const router = Router();
router.use(authMiddleware);

router.get('/', listNotifications);
router.post('/read-all', markAllRead);

export default router;
