import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware';
import { createRechargeCheckout, getSubscriptionSummary } from '../controllers/paymentController';

const router = Router();
router.use(authMiddleware);

router.get('/summary', getSubscriptionSummary);
router.post('/checkout', createRechargeCheckout);

export default router;
