import { Router } from 'express';
import { apiKeyMiddleware } from '../middlewares/apiKeyMiddleware';
import { executarConsultaApiB2B } from '../controllers/consultaController';

const router = Router();

// API B2B Dinâmica — todo produto criado no Admin fica automaticamente disponível
router.post('/consulta/:codigo', apiKeyMiddleware, executarConsultaApiB2B);
router.get('/consulta/:codigo', apiKeyMiddleware, executarConsultaApiB2B);

export default router;
