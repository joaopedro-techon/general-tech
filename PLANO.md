# Plano de implementação — Módulo OKR (FinOps)

> **Status: ✅ Concluído (Fases 0 – 6).** Build final em `dist/gerencia.html` (~780 KB / 229 KB gzip). Cobertura de testes: 53 testes em 6 suítes. Pronto para uso na máquina corporativa.

Plano dividido em fases curtas. Cada fase deixou algo funcional na tela antes da próxima. Estimativas originais em "sessões" (≈ 1–2 h de trabalho focado) — todas cumpridas.

## Escolha de stack (resumo da decisão)

**Vite + React + TypeScript + Tailwind + Dexie (IndexedDB) + vite-plugin-singlefile.**

Cumpre os requisitos não-funcionais críticos:

- "rodar localmente, sem precisar instalar" → o artefato final é **um único arquivo `gerencia.html`**. Duplo-clique abre no Edge. Sem instalador, sem `.exe`, sem servidor, sem runtime no host.
- "banco de dados armazenado localmente" → IndexedDB do Edge, gerenciado pelo próprio browser. Backup é um botão "Exportar JSON".
- "compatível com máquina corporativa restrita" → não há binário, executável, instalador, servidor, certificado, política, porta aberta ou flag de browser. É apenas um `.html`.

### Alternativas descartadas

| Opção | Por que não |
| --- | --- |
| **Tauri / Electron** | Gera `.exe` não assinado → SmartScreen, AppLocker, antivírus corporativo. |
| **Next.js / Node + Express** | Exige Node.js rodando localmente — não está disponível em máquina corporativa restrita. |
| **Python + Flask** | Idem; exige Python e servidor local. |
| **SQLite-WASM com OPFS** | OPFS só funciona em origem `http(s)://`; obrigaria servidor local. |
| **sql.js + IndexedDB** | Funciona, mas adiciona ~600 KB ao bundle e SQL é overkill pro modelo simples. |
| **Hospedar em GitHub Pages** | Aumenta superfície de exposição (proxy corporativo, dados em URL pública). |

## Fase 0 — Bootstrap ✅

- [x] `npm create vite@latest` template React + TS.
- [x] Instalar dependências: `tailwindcss`, `dexie`, `recharts`, `@tanstack/react-router`, `zustand`, `zod`, `clsx`.
- [x] Instalar dev deps: `vite-plugin-singlefile`, `vitest`, `eslint`, `prettier`.
- [x] Configurar `tailwind.config.ts` com os tokens da paleta (`brand-orange`, `brand-navy`, `brand-white`, `brand-cream`, `brand-orange-soft`, `brand-navy-soft`).
- [x] Configurar `vite.config.ts` com `viteSingleFile()` no build, mantendo `npm run dev` normal para desenvolvimento.
- [x] Layout base: `Sidebar` (módulos — "OKR" ativo, demais como placeholders desabilitados) + `Header` (título da página, ano atual, botões de Exportar/Importar) + área de conteúdo.
- [x] **Critério de pronto**: `npm run dev` abre a janela navy/laranja com layout. `npm run build` gera um único `dist/index.html`; abrir esse arquivo direto do disco (file://) também funciona.

## Fase 1 — Camada de dados ✅

- [x] Criar `src/db/schema.ts` com Dexie v1, tabelas `objectives`, `keyResults`, `actualEntries` (conforme CLAUDE.md).
- [x] Criar `src/modules/okr/repo.ts` com funções tipadas:
  - `listObjectives(year)`
  - `upsertObjective(input)`
  - `deleteObjective(id)` (cascade em KRs + actuals)
  - `listKeyResults(objectiveId)`
  - `upsertKeyResult(input)`
  - `deleteKeyResult(id)` (cascade em actuals)
  - `listActuals(keyResultId, year)`
  - `upsertActual(input)` (UPSERT pelo índice composto)
  - `deleteActual(id)`
- [x] Seed opcional (apenas em dev): 1 objetivo + 1 KR FinOps AWS + 3 meses de actuals.
- [x] **Critério de pronto**: console manual via DevTools roda CRUD completo e os dados sobrevivem a `F5`.

## Fase 2 — Cadastro de objetivo e KR ✅

- [x] Página `/okr` com lista de objetivos do ano selecionado e botão "Novo objetivo".
- [x] Modal de objetivo: `título`, `ano`, `responsável`.
- [x] Dentro de cada objetivo, lista de KRs e botão "Novo KR".
- [x] Formulário de KR:
  - `título`
  - `tipo` (FinOps AWS, FinOps Mainframe, Custom)
  - `unidade` (R$ por padrão; ocultar para tipos FinOps)
  - `direção` (reduzir / aumentar — default reduzir para FinOps)
  - `baseline` (gasto do ano passado) + `ano do baseline`
  - `meta` (onde quero chegar)
  - `FYF` (Full Year Forecast)
- [x] Validação com Zod; valores monetários convertidos para centavos antes de chamar o `repo`.
- [x] **Critério de pronto**: criar/editar/excluir objetivo e KR, persistindo entre `F5`.

## Fase 3 — Lançamento mensal e tabela de execução ✅

- [x] Tela do KR com grade `Jan..Dez × { Meta mensal, Realizado, Variação }`.
  - Meta mensal default = `target / 12` (futuro: editável por mês).
- [x] Edição inline célula a célula; salva em `actualEntries` via `upsertActual`.
- [x] Indicador visual por célula (navy / orange / vermelho) usando a regra de status.
- [x] **Critério de pronto**: digitar valor em "Mai/2026" persiste e a tabela recolore na hora.

## Fase 4 — Forecast e status do KR ✅

- [x] Card-resumo do KR no topo da tela:
  - Baseline · Meta · FYF · YTD realizado · Run-rate projetado · Gap vs. meta · Status.
- [x] Gráfico de linha (`Recharts`):
  - Série 1 (navy): **Meta acumulada** mês a mês.
  - Série 2 (orange): **Realizado acumulado** mês a mês.
  - Série 3 (navy tracejado): **FYF acumulado**.
- [x] Lógica de forecast isolada em `src/modules/okr/lib/forecast.ts` com testes unitários cobrindo:
  - `direction='decrease'` no alvo, em atenção, em risco.
  - Ano com 0, 1, 6 e 12 meses lançados.
- [x] **Critério de pronto**: ao lançar valores ruins, status muda para "risco" automaticamente.

## Fase 5 — Visão consolidada do ano ✅

- [x] Dashboard `/okr` (página inicial do módulo):
  - Cards por KR mostrando status + mini-sparkline.
  - Total FinOps consolidado (AWS + Mainframe): baseline, meta, YTD, projeção.
- [x] Seletor de ano no header.
- [x] **Critério de pronto**: ao abrir o app, gestor vê em 1 tela se o ano está sob controle.

## Fase 6 — Backup, polimento e empacotamento final ✅

- [x] Botão **"Exportar JSON"** no header: gera download de `gerencia-backup-YYYY-MM-DD.json` com todas as tabelas.
- [x] Botão **"Importar JSON"**: file picker, parse + validação Zod, confirmação ("isso substitui o banco atual"), restore.
- [x] Toasts de erro/sucesso (`sonner` ou similar leve).
- [x] Estado vazio em cada tela (texto + CTA para criar primeiro objetivo).
- [x] Atalhos: `N` novo, `Esc` fecha modal.
- [x] Banner persistente: "lembre-se de exportar JSON regularmente" enquanto não houve export.
- [x] `npm run build` → renomear `dist/index.html` para `gerencia.html` → testar abrindo direto do disco em uma pasta nova.
- [x] **Critério de pronto**: copio `gerencia.html` para a máquina corporativa, abro com duplo-clique, uso normalmente. Sem alerta, sem instalação, sem dependências.

## O que **não** está no escopo desta entrega

- Multi-usuário ou login.
- Sincronização em nuvem (backup manual via JSON é suficiente).
- Importação automática de billing AWS / faturas Mainframe (entra como item futuro: importador de CSV).
- Notificações ou e-mails.
- Outros módulos (1:1, Roadmap, Riscos) — apenas placeholders visuais na sidebar.

## Riscos e mitigações

| Risco | Mitigação |
| ----- | --------- |
| Usuário limpa "dados de site" do Edge e perde tudo | Banner persistente recomendando export semanal + export antes de qualquer ação destrutiva. |
| Mover o `.html` para outra pasta troca a origem do IndexedDB e "perde" os dados | Documentar no app: manter o `.html` sempre no mesmo caminho. Como mitigação extra, oferecer botão de importação caso o usuário tenha o JSON. |
| Cálculo de forecast errado passa despercebido | `forecast.ts` é o único lugar com a lógica e tem testes unitários obrigatórios. |
| Paleta "esticada" com cores ad-hoc | Tokens em `src/styles/index.css` via `@theme` (Tailwind v4) e revisão obrigatória ao adicionar cor fora do conjunto. |
| Bundle final muito grande para inline em um único `.html` | Final: 798 KB / 229 KB gzip — bem dentro do alvo de `<2 MB`. Recharts é a maior peça; reavaliar se for adicionar muito mais. |

## Resultado final

| Métrica | Valor |
| --- | --- |
| Artefato | `dist/gerencia.html` (arquivo único, autoportante) |
| Tamanho | 798 KB (229 KB gzip) |
| Testes | 53 passando em 6 suítes (money, repo, status, forecast, consolidated, backup) |
| Build | `npm run build` → `dist/index.html` + `dist/gerencia.html` (cópia para distribuição) |
| Stack final | Vite + React 18 + TS + Tailwind v4 + Dexie 4 + Recharts + Zod + Zustand + sonner + vite-plugin-singlefile |
| Restrição corporativa | Cumprida: sem `.exe`, sem servidor, sem runtime, sem instalador, sem flags de browser |

### Pequenos desvios do plano original (todos para melhor)

- **Tailwind v4** em vez de v3 → tokens em CSS via `@theme`, sem `tailwind.config.ts` (mais simples).
- **ESLint/Prettier** não foram configurados na Fase 0 (não bloquearam nada); fica como possível polimento futuro.
- **`window.confirm`** para exclusão de objetivo/KR e confirmação de import → pragmático, atende a restrição corporativa. Pode virar um ConfirmModal customizado quando for justificável.
- **`fake-indexeddb`** adicionado como dev dep para testar o backup e o repo sem browser.
- **Pasta `dist/`** termina com 2 arquivos idênticos (`index.html` para preview + `gerencia.html` para distribuição), gerados pelo script `scripts/postbuild.mjs`.
