# ADR-003: Criptografia de Credenciais, Anti-SSRF e Isolamento InfinityPay

- **Status**: Aceito
- **Data**: 2026-12-21

## Contexto
Como provedores de API externa são cadastrados dinamicamente pelo SuperAdmin, surgem dois vetores críticos: armazenamento de chaves/tokens no banco e risco de SSRF em URLs configuradas dinamicamente. Além disso, o gateway InfinityPay (`godwaytecnologia`) é compartilhado com Renacred e InfoSinistros.

## Decisão
1. Criptografar `authSecretEncrypted` em repouso com **AES-256-GCM** usando `ENCRYPTION_KEY` do `.env`, mascarando o valor nas respostas do Admin.
2. Aplicar guarda **anti-SSRF** antes de toda requisição de provedor ou probe: validar esquema HTTP/HTTPS, resolver DNS/IP e bloquear faixas loopback, privadas e link-local (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`).
3. Isolar pagamentos InfinityPay com prefixo exclusivo `ANV-` no `order_nsu` e webhook dedicado idempotente em `/api/webhooks/infinitypay`.
