import { Router } from 'express';
import { handleInfinityPayWebhook } from '../controllers/paymentController';

const router = Router();
router.post('/infinitypay', handleInfinityPayWebhook);

export default router;
