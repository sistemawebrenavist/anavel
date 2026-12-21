# Checklist UX, Responsividade & Acessibilidade — UI UX Pro Max Skill

| Tela | Responsividade (Desktop/Mobile) | Acessibilidade (WCAG 2.1 AA) | Fluxo & Clareza (Humanizer) | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Login** (`/login`) | Split desktop (`lg:flex-row`) colapsa para formulário limpo em mobile | Labels explícitos (`htmlFor`), `autoComplete`, toggle de senha com `aria-label`, foco visível `:focus-visible` | Copy direta pt-BR, sem jargões | OK |
| **Dashboard Associado** (`/dashboard`) | Grid `1 -> 2 -> 4` colunas + tabela com `overflow-x-auto` | Contraste ≥ 4.5:1 nos cards de saldo e banco compartilhado (`#00843D` sobre `#F0FDF4`) | Destaque claro de consultas gratuitas | OK |
| **Catálogo de Produtos** (`/produtos`) | Grid `1 -> 2 -> 3` colunas + filtro de categorias com wrap | Botões semânticos `type="button"` e busca `type="search"` | Zero exposição de fontes terceiras | OK |
| **Hub de Consulta & Laudo** (`/consultar`) | Formulário adaptativo + banner com `role="status"` e `aria-live="polite"` | Máscaras automáticas por `inputType`, suporte a impressão (`print:hidden`) | Banner de economia fiel ao padrão ANAVEL | OK |
| **Relatório de Consumo** (`/relatorio-consumo`) | Tabela responsiva + visualização inline do laudo | Botões com rótulo textual claro | Diferencia tarifa vs reuso R$ 0,00 | OK |
| **Minha Assinatura** (`/minha-assinatura`) | Cards empilháveis + botões de atalho Pix | Inputs numéricos com mínimo dinâmico | Fluxo direto InfinityPay | OK |
| **Chaves API & Docs B2B** (`/api-keys`, `/docs`) | Blocos `pre` com rolagem horizontal + cópia em 1 clique | `aria-label` nos botões de cópia | Endpoints gerados dinamicamente | OK |
| **Admin: Provedores, Produtos (Wizard), Regras, Associados** | Formulários em grid responsivo + lista de campos com scroll controlado | Checkboxes nativos acessíveis no Seletor Visual de Parâmetros | Ordem lógica: testar fonte → escolher campos → preço/margem → publicar | OK |
