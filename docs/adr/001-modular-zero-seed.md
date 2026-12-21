# ADR-001: Arquitetura 100% Modular e Zero-Seed de Catálogo

- **Status**: Aceito
- **Data**: 2026-12-21

## Contexto
No projeto Renacred, o catálogo de produtos (`E1`–`E24`), suas integrações primárias/contingências e as regras de negócio estavam definidos em arrays TypeScript estáticos e arquivos JSON em disco (`pricing-overrides.json`). Toda adição de fonte ou ajuste de regra exigia edição de código e novo deploy.

## Decisão
No ANAVEL, **nenhum produto, categoria, provedor, contingência ou regra** existe em arrays estáticos ou seeds automáticos. Todas essas entidades residem no PostgreSQL (`anavel_production`) com CRUD completo no Painel Admin:
- `ProductCategory`, `IntegrationProvider`, `Product`, `ProductIntegration`, `BusinessRule`.
- O cadastro de produtos segue um Wizard em 3 etapas começando pelo teste da integração (`POST /api/admin/products/probe`) e seleção visual dos campos exibidos no laudo (`Product.displayConfig` + `ProductIntegration.fieldMapping`).
- A publicação na API B2B (`/v1/consulta/:slugOuCodigo`) e na documentação `/docs` é automática.

## Consequências
- Autonomia operacional total para criar produtos, trocar provedores, ajustar custos/margens e ligar/desligar regras sem deploy.
- O primeiro acesso administrativo é criado explicitamente via script SQL idempotente (`server/scripts/create-superadmin.sql`).
