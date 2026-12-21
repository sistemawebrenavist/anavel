# Relatório de Auditoria de Segurança — Security Audit Skill

## Escopo Auditado
Autenticação JWT, autorização RBAC, isolamento multi-tenant, criptografia de credenciais de provedores, SSRF em integrações dinâmicas, sigilo Whitelabel, gateway InfinityPay, headers HTTP e dependências.

## Achados, Controles Aplicados e Evidências

| ID | Severidade | Vetor / Risco | Controle Implementado | Evidência |
| :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | Crítica | **SSRF via URLs dinâmicas** cadastradas em `IntegrationProvider` | Guarda `assertSafeExternalUrl()` bloqueia protocolos fora de HTTP/HTTPS, `localhost`, `.internal`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.169.254` e `::1`, validando também DNS. | `server/src/services/ssrfGuard.service.ts` + teste automatizado |
| **SEC-02** | Crítica | **Vazamento de segredos de provedores** no banco ou respostas Admin | Tokens criptografados em repouso com **AES-256-GCM** (`ENCRYPTION_KEY`); listagens retornam apenas `authSecretHint` (`****F396`) e nunca `authSecretEncrypted`. | `server/src/services/crypto.service.ts` + `adminCatalogController.ts` |
| **SEC-03** | Alta | **Exposição de fontes terceiras / custos internos** a clientes | Sanitização Whitelabel invariante remove domínios, tokens e chaves técnicas (`api_central`, `fornecedor`, `token`). Controllers de associados e API B2B nunca retornam `providerCost`, `integrationId` ou erros brutos de upstream. | `server/src/services/normalizer.service.ts` + `consultaController.ts` |
| **SEC-04** | Alta | **Quebra de isolamento multi-tenant / RBAC** | Rotas `/api/admin/*` exigem `authMiddleware` + `superAdminMiddleware`; consultas/chaves/pagamentos filtram estritamente por `req.user.companyId`. | `authMiddleware.ts`, `adminRoutes.ts`, `apiKeyController.ts` |
| **SEC-05** | Média | **Colisão de webhooks InfinityPay** na conta compartilhada `godwaytecnologia` | Prefixo exclusivo `ANV-` no `order_nsu`, webhook ignora NSUs sem prefixo `ANV-` e aplica idempotência (`if (payment.status === 'PAID')`). | `infinitypay.service.ts` + `paymentController.ts` |
| **SEC-06** | Média | **Exposição de senha do SuperAdmin no repositório** | Script SQL `server/scripts/create-superadmin.sql` armazena exclusivamente hash `bcryptjs` (custo 10), sem senha em texto plano. | `server/scripts/create-superadmin.sql` |
| **SEC-07** | Média | **Headers HTTP & CORS** | `helmet()` ativo no Express + whitelist `ALLOWED_ORIGINS` em produção + `trust proxy` para IP real atrás do OpenResty/Cloudflare. | `server/src/index.ts` |

## Pendências de Produção (Checklist de Deploy)
- Configurar `JWT_SECRET`, `JWT_SECRET_LAUDO` e `ENCRYPTION_KEY` (64 chars hex aleatórios) no `/opt/anavel/server/.env` antes de subir o container.
- Executar `npm audit` periodicamente e atualizar dependências transitivas no ciclo de manutenção.
