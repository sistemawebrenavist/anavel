import { Router } from 'express';
import { authMiddleware } from '../middlewares/authMiddleware';
import {
  executarConsultaWeb,
  listarCatalogoAssociado,
  listarHistoricoAssociado,
  obterDetalhesConsulta,
  verificarAutenticidadeLaudo,
} from '../controllers/consultaController';

const router = Router();

// Verificação pública de autenticidade de laudo via QR Code
router.get('/verificar/:token', verificarAutenticidadeLaudo);

// Rotas autenticadas do Portal do Associado
router.get('/catalogo', authMiddleware, listarCatalogoAssociado);
router.get('/historico', authMiddleware, listarHistoricoAssociado);
router.get('/:id', authMiddleware, obterDetalhesConsulta);
router.post('/:codigo', authMiddleware, executarConsultaWeb);

export default router;
