import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware';
import { createApiKey, deleteApiKey, listApiKeys, updateApiKey } from '../controllers/apiKeyController';

const router = Router();
router.use(authMiddleware);

router.get('/', listApiKeys);
router.post('/', createApiKey);
router.put('/:id', updateApiKey);
router.delete('/:id', deleteApiKey);

export default router;
