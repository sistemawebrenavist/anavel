# AGENTS.md — Contexto de Engenharia ANAVEL

## Arquitetura e Regras Invioláveis

1. **Zero Seed de Catálogo / Zero Array Estático**: nunca criar listas hardcoded de produtos, provedores ou regras no código. Tudo reside no PostgreSQL via Prisma (`ProductCategory`, `IntegrationProvider`, `Product`, `ProductIntegration`, `BusinessRule`).
2. **Sigilo Absoluto de Fontes para Clientes (Whitelabel)**: nenhuma rota voltada a associados (`/api/consultas/*`, `/v1/*`, PDF, XLSX, erros 503) pode retornar nome de provedor, URL, token, `integrationId`, `providerCost` ou `attemptsLog`. Esses dados são restritos a `SUPER_ADMIN`.
3. **Infraestrutura Isolada**: porta `3004` (isolada de Renacred `3002` e AutoSinistros `3003`), banco `anavel_production`, container `anavel-api`, prefixo Redis `anavel:`, pasta `/opt/anavel`, domínio `anavel.com.br` / `api.anavel.com.br`.
4. **Gateway InfinityPay Compartilhado**: usar sempre prefixo `ANV-` no `order_nsu` e webhook dedicado `/api/webhooks/infinitypay` com tratamento idempotente.
5. **Segurança**: credenciais de provedores criptografadas com AES-256-GCM (`ENCRYPTION_KEY`); validação anti-SSRF obrigatória em toda URL dinâmica de `IntegrationProvider`; RBAC estrito em todas as rotas `/api/admin/*`.
6. **Skills Obrigatórias**: Humanizer (copy pt-BR clara), Motion Design (`prefers-reduced-motion` + GPU-only), Impeccable (hierarquia/tipografia), Vibe Coding Toolkit (ADRs + CHANGELOG + testes), Security Audit e UI UX Pro Max (WCAG 2.1 AA).
