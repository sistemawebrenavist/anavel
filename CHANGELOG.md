# Changelog — ANAVEL

## [1.0.0] - 2026-12-21
### Adicionado
- Estrutura completa da plataforma **ANAVEL** (React 18 + Vite + TypeScript + Tailwind + Express + Prisma + PostgreSQL) isolada do Renacred.
- Conversão da `Logo.jpeg` oficial para PNG com fundo transparente (`public/logo-anavel.png` + `src/assets/logoBase64.ts`).
- Motor modular 100% orientado a banco de dados (zero seeds de catálogo / zero arrays estáticos):
  - CRUD completo de Categorias, Provedores (AES-256-GCM + anti-SSRF), Produtos (Wizard 3 etapas com teste real `POST /api/admin/products/probe` e **Seletor Visual de Parâmetros**), Integrações/Contingências com custos reais e Motor de Regras Configuráveis (14 regras mapeadas do Renacred e InfoSinistros).
- **Banco de Dados Compartilhado Híbrido** (`shared_query_records`) com variações de placa Mercosul ↔ Antiga, fallback opcional InfoSinistros e banner de consulta não tarifada com Cidade/UF.
- **Sigilo Absoluto de Fontes (Whitelabel)** no Portal do Associado, PDFs, XLSX e API B2B.
- **API B2B Dinâmica** (`/v1/consulta/:slugOuCodigo`) com publicação automática por produto, chaves `x-api-key`, whitelist de IPs, rate limit e `/docs` dinâmico.
- Gateway **InfinityPay** (`godwaytecnologia`) isolado por prefixo `ANV-` e webhook idempotente.
- Script SQL idempotente do SuperAdmin (`server/scripts/create-superadmin.sql`).
- Infraestrutura isolada VPS (`porta 3003`, `anavel_production`, `anavel-api`, `nginx-anavel.conf`, `deploy.sh`, `deploy-vps.ps1`, `docs/dns-setup.md`).
- Entregáveis de qualidade: `DESIGN.md`, `PRODUCT.md`, `AGENTS.md`, `docs/motion-spec.md`, `docs/adr/`, `docs/impeccable-review.md`, `docs/ux-checklist.md` e `docs/security-audit.md`.
