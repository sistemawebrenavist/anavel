# ADR-002: Banco de Dados Compartilhado Híbrido e Sigilo de Fontes

- **Status**: Aceito
- **Data**: 2026-12-21

## Contexto
A proposta de valor da ANAVEL baseia-se em um acervo compartilhado entre associados: quando outro associado já consultou e pagou por determinado veículo dentro da janela configurada, a consulta pode ser reaproveitada sem nova cobrança (exibindo cidade/UF e data da consulta anterior).

## Decisão
- Criar a tabela `shared_query_records` no banco isolado `anavel_production`, indexada por `productId` + `normalizedKey` + `alternateKeys` (variações automáticas de placa Mercosul ↔ Antiga).
- Permitir, via regra configurável (`SHARED_DATABASE_CACHE`), consulta opcional de fallback à base InfoSinistros (`INFOSINISTROS_DATABASE_URL`) quando habilitado no produto.
- Impor sigilo absoluto de fontes (100% Whitelabel): associados e integradores B2B nunca recebem nome de provedor, URL, token, `integrationId`, `providerCost` ou detalhes de contingência.
