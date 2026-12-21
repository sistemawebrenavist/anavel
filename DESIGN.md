# Design System: ANAVEL (Associação Nacional dos Revendedores de Veículos)

<!-- impeccable:design-schema 1 -->

## Identidade Visual

A identidade visual da **ANAVEL** parte diretamente da marca oficial (`public/logo-anavel.png` com fundo transparente):

- **Azul Institucional (`#00338D` / `#002266`)**: cor principal de navegação ativa, cabeçalhos de laudos, títulos e botões primários.
- **Verde Bandeira (`#00843D` / `#006B31`)**: ações de destaque, status positivo, saldo disponível e banner de economia do Banco de Dados Compartilhado.
- **Amarelo Ouro (`#FFCC00` / `#B45309`)**: acentos da marca, alertas administrativos e indicadores de atenção (usando `#B45309` sobre superfícies claras para contraste WCAG AA ≥ 4.5:1).
- **Superfícies Claras Corporativas (`#FFFFFF` e `#F8FAFC`)**: alta legibilidade documental, bordas nítidas (`#E2E8F0`) e densidade equilibrada de portal B2B, seguindo exatamente a estrutura de layout do Renacred.

### Regras Impeccable (Proibições e Garantias)
- Sem textos com gradiente decorativo (`bg-clip-text text-transparent`).
- Sem halos ou orbes desfocados (`blur-3xl`) em telas operacionais.
- Sem jargões artificiais ou rótulos inflados.
- Contrastes mínimos WCAG 2.1 AA (4.5:1 para texto normal, 3:1 para elementos grandes e ícones de interface).
- Numerais tabulares (`font-mono tabular-nums`) obrigatórios para valores em reais (`R$`), placas, CPF/CNPJ, códigos e datas.

---

## Tokens de Cor

| Token | Hex | Utilização |
| :--- | :--- | :--- |
| `anavel-blue` | `#00338D` | Botão primário, estado ativo na sidebar, títulos de seção de laudo |
| `anavel-blue-dark` | `#002266` | Hover azul e cabeçalhos de tabelas/PDF |
| `anavel-blue-soft` | `#EFF6FF` | Destaque suave de seleção e badges informativos |
| `anavel-green` | `#00843D` | CTA verde, saldo positivo, ícone de gratuidade |
| `anavel-green-hover` | `#006B31` | Hover de CTA verde |
| `anavel-green-soft` | `#F0FDF4` | Banner de consulta reaproveitada no Banco Compartilhado |
| `anavel-gold` | `#FFCC00` | Linha de acento institucional e destaque de marca |
| `anavel-gold-dark` | `#B45309` | Texto e badge de atenção sobre fundo claro |
| `anavel-surface` | `#FFFFFF` | Sidebar, cards, tabelas e modais |
| `anavel-bg` | `#F8FAFC` | Fundo geral do portal |
| `anavel-border` | `#E2E8F0` | Contornos e divisórias |

---

## Tipografia

- **UI e Títulos**: `Plus Jakarta Sans`, fallback `Inter, sans-serif`.
- **Valores, Documentos e Códigos**: `JetBrains Mono`, `tabular-nums`.

---

## Componentes Oficiais

1. **`<AnavelLogo />`**: renderiza `/logo-anavel.png` (fundo transparente) com proporção preservada nos tamanhos `sm`, `md` e `lg`.
2. **Banner de Banco Compartilhado**: caixa verde suave (`#F0FDF4`, borda `#86EFAC`) com destaque claro quando uma consulta é reaproveitada sem tarifa, exibindo cidade/UF e tempo decorrido da consulta original.
3. **Badge Financeiro de Saldo/Ciclo**: exibe saldo pré-pago disponível, limite/vencimento pós-pago ou status de conta ilimitada/trial no topo da aplicação.
4. **Laudo Universal ANAVEL**: exibe exclusivamente os parâmetros configurados pelo administrador no produto, com cabeçalho institucional, hash pericial (`ANV-...`), QR Code de validação e exportação em PDF e Excel (XLSX), sem qualquer exposição de fornecedores terceiros.
