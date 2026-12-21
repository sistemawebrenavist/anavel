import { Router } from 'express';
import { authMiddleware, superAdminMiddleware } from '../middlewares/authMiddleware';
import {
  batchUpdatePricing,
  createCategory,
  createProduct,
  createProvider,
  createRule,
  deleteCategory,
  deleteProduct,
  deleteProvider,
  deleteRule,
  listCategories,
  listProductsAdmin,
  listProviders,
  listRules,
  probeProductIntegration,
  updateCategory,
  updateProduct,
  updateProvider,
  updateRule,
} from '../controllers/adminCatalogController';
import {
  adjustCompanyCredits,
  createCompanyApiKeyAdmin,
  createCompanyUser,
  createCompanyWithAdmin,
  deleteCompany,
  deleteCompanyApiKeyAdmin,
  getAdminDashboard,
  getCompanyStatementAdmin,
  impersonateCompany,
  listApiLogsAdmin,
  listCompanies,
  listCompanyApiKeysAdmin,
  listCompanyUsers,
  toggleUserStatus,
  updateCompany,
  updateUserPasswordAdmin,
} from '../controllers/adminManagementController';
import { listAdminSettings, upsertAdminSettings } from '../controllers/settingsController';

const router = Router();
router.use(authMiddleware, superAdminMiddleware);

router.get('/dashboard', getAdminDashboard);

// Categorias
router.get('/categories', listCategories);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);

// Provedores de Integração
router.get('/providers', listProviders);
router.post('/providers', createProvider);
router.put('/providers/:id', updateProvider);
router.delete('/providers/:id', deleteProvider);

// Produtos + Probe + Tabela de Preços em Lote
router.get('/products', listProductsAdmin);
router.put('/products/pricing-batch', batchUpdatePricing);
router.post('/products/probe', probeProductIntegration);
router.post('/products', createProduct);
router.put('/products/:id', updateProduct);
router.delete('/products/:id', deleteProduct);

// Motor de Regras Configuráveis
router.get('/rules', listRules);
router.post('/rules', createRule);
router.put('/rules/:id', updateRule);
router.delete('/rules/:id', deleteRule);

// Associados (Empresas), Créditos, Impersonate, Usuários, API Keys & Extrato
router.get('/companies', listCompanies);
router.post('/companies', createCompanyWithAdmin);
router.put('/companies/:id', updateCompany);
router.delete('/companies/:id', deleteCompany);
router.post('/companies/:id/credits', adjustCompanyCredits);
router.post('/companies/:id/impersonate', impersonateCompany);
router.get('/companies/:id/users', listCompanyUsers);
router.post('/companies/:id/users', createCompanyUser);
router.put('/users/:userId/status', toggleUserStatus);
router.put('/users/:userId/password', updateUserPasswordAdmin);
router.get('/companies/:id/api-keys', listCompanyApiKeysAdmin);
router.post('/companies/:id/api-keys', createCompanyApiKeyAdmin);
router.delete('/api-keys/:keyId', deleteCompanyApiKeyAdmin);
router.get('/companies/:id/statement', getCompanyStatementAdmin);

// Auditoria de Logs API B2B
router.get('/logs', listApiLogsAdmin);

// Configurações da Plataforma (PlatformSetting)
router.get('/settings', listAdminSettings);
router.put('/settings', upsertAdminSettings);

export default router;
