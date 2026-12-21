import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware';
import {
  executarConsultaWeb,
  listarCatalogoAssociado,
  listarHistoricoAssociado,
  listarVitrinePublica,
  obterDetalhesConsulta,
  verificarAutenticidadeLaudo,
} from '../controllers/consultaController';

const router = Router();

// Rotas públicas (verificação de laudo e vitrine whitelabel da landing page)
router.get('/vitrine', listarVitrinePublica);
router.get('/verificar/:token', verificarAutenticidadeLaudo);

// Rotas autenticadas do Portal do Associado
router.get('/catalogo', authMiddleware, listarCatalogoAssociado);
router.get('/historico', authMiddleware, listarHistoricoAssociado);
router.get('/:id', authMiddleware, obterDetalhesConsulta);
router.post('/:codigo', authMiddleware, executarConsultaWeb);

export default router;
