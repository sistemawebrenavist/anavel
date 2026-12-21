# Especificação de Movimento — ANAVEL (Motion Design Skill)

## Princípios

1. **Propósito funcional**: animações comunicam mudança de estado (carregamento de consulta, revelação do banner de economia, abertura de modais, transição de etapas do Wizard), nunca decoração ociosa.
2. **Desempenho 60fps**: animar apenas propriedades compostas por GPU (`transform` e `opacity`). Evitar animar `width`, `height`, `top`, `left` ou `box-shadow` pesados.
3. **Acessibilidade (`prefers-reduced-motion`)**: todas as animações e transições respeitam `@media (prefers-reduced-motion: reduce)`, reduzindo durações a `0.01ms` e removendo deslocamentos espaciais.

## Tokens de Duração e Curva

| Interação | Duração | Curva (Easing) | Propriedades |
| :--- | :--- | :--- | :--- |
| Hover de botões, links e linhas de tabela | `150ms` | `ease-out` | `background-color`, `border-color`, `color` |
| Abertura de modal / popover / dropdown | `180ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `opacity`, `transform: scale(0.97 -> 1)` |
| Revelação de laudo e banner de Banco Compartilhado | `220ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `opacity`, `transform: translateY(8px -> 0)` |
| Transição entre etapas do Wizard de Produto | `200ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | `opacity`, `transform: translateY(6px -> 0)` |
| Skeleton / indicador de consulta em andamento | `1200ms` (loop suave) | `ease-in-out` | `opacity` |

## Alternativa `prefers-reduced-motion`

Implementada globalmente em `src/globals.css`:
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```
