# Revisão Visual — Impeccable (`DESIGN.md` & Interface ANAVEL)

## Avaliação por Dimensão

1. **Hierarquia & Composição**:
   - Paridade estrutural preservada com o Renacred (Sidebar fixa `w-64`, Header `h-16` com badge financeiro e sino de notificações, container principal `max-w-[1440px]`).
   - Divisórias nítidas (`border-anavel-border` `#E2E8F0`), zero orbes desfocados, zero gradientes em texto.
2. **Tipografia & Densidade**:
   - `Plus Jakarta Sans` para títulos e navegação; `JetBrains Mono` com `tabular-nums` em todos os valores monetários (`R$`), placas, CPF/CNPJ, datas e hashes periciais.
3. **Consistência da Marca ANAVEL**:
   - Logo oficial convertida para PNG transparente (`public/logo-anavel.png`, `1440x522`) mantendo os ícones brancos internos preservados e integrando-se de forma limpa na Sidebar, Login, Laudo e PDFs.
   - Acento tricolor institucional (`anavel-green` `#00843D`, `anavel-gold` `#FFCC00`, `anavel-blue` `#00338D`) aplicado com sobriedade.
4. **Acabamento de Estados Vazios & Feedback**:
   - Como o sistema nasce sem seeds de catálogo, todas as tabelas e cards exibem estados vazios objetivos orientando a próxima ação (sem mensagens genéricas ou placeholder falso).
