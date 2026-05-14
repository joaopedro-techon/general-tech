# Gerência — Painel de Gestão Pessoal

Aplicação **web local** (sem instalação, sem `.exe`, sem servidor) para um gestor acompanhar suas atividades. O primeiro módulo entregue é **OKR** com foco inicial em **FinOps**. A arquitetura é pensada para crescer recebendo novos módulos (1:1, Roadmap, Riscos, etc.) sem refatoração estrutural.

> **Status atual:** Módulo OKR ✅ entregue (Fases 0 – 6). Build em `dist/gerencia.html` (~798 KB / 229 KB gzip). 53 testes passando. Veja `PLANO.md` para o histórico.

## Restrição-chave que guia toda a arquitetura

O app rodará em **máquina corporativa com restrições de segurança**. Por isso, é proibido nesta stack qualquer coisa que precise de aprovação do time de SecOps:

- ❌ Nenhum executável (`.exe`, `.msi`, instalador).
- ❌ Nada de Tauri/Electron/AppImage.
- ❌ Não exigir Node.js, Python, Rust ou outro runtime no host **para usar** o app (no host de **dev** é OK).
- ❌ Não exigir servidor local rodando (sem `npm start`, sem `python -m http.server`).
- ❌ Não exigir flags de browser, certificados, ou alteração de política.
- ✅ Permitido: abrir um arquivo `.html` no Edge corporativo.
- ✅ Permitido: navegar para uma URL pública (ex.: GitHub Pages) **se** isso for confortável; o default é tudo offline em disco.

Tudo o que for proposto neste projeto precisa passar nesse filtro.

## Stack

- **Vite + React 18 + TypeScript** — frontend.
- **Tailwind CSS v4** — estilização. Tokens da paleta moram em `src/styles/index.css` via `@theme` (não em `tailwind.config.ts` — Tailwind v4 não precisa de config file).
- **Dexie.js** (sobre **IndexedDB**) + **dexie-react-hooks** (`useLiveQuery`) — persistência local + reatividade automática quando o banco muda.
- **Recharts** — gráficos (chart principal de evolução + sparklines nos cards).
- **Zustand** — estado de UI (atualmente: `useBackupStore` para `lastExportAt`). Dados de domínio sempre vêm do Dexie via `useLiveQuery`.
- **Zod** — validação de formulários e do JSON de backup.
- **sonner** — toasts de sucesso/erro (Export/Import).
- **vite-plugin-singlefile** — empacota o build inteiro em **um único `index.html`** com todo JS/CSS inline. `scripts/postbuild.mjs` copia para `dist/gerencia.html` (artefato de distribuição).
- **fake-indexeddb** (dev) — habilita testar a camada de dados com Vitest, sem browser.

> **TanStack Router** foi instalado mas **não está sendo usado**. A navegação atual é via estado local em `OkrPage` (`selectedKrId`) e em `AppShell` (`activeModule`). Se adicionar mais módulos com rotas profundas, considerar trocar — por ora não justifica.

### Por que IndexedDB (via Dexie) e não SQLite-WASM/OPFS

- **IndexedDB funciona em `file://`** (abrir o `.html` direto do disco). OPFS exige origem `http(s)://`, o que voltaria a forçar um servidor local.
- Volume de dados é minúsculo (centenas de linhas por ano). Não precisa de SQL.
- Dexie tem versionamento de schema e migrations, então cobre a necessidade que justificaria SQLite.
- Backup vira um botão "Exportar JSON" — corporativamente seguro, fácil de versionar em OneDrive/Git.

## Paleta (obrigatória em toda a UI)

| Token Tailwind        | Hex       | Uso                                   |
| --------------------- | --------- | ------------------------------------- |
| `brand-orange`        | `#F77F00` | CTAs, destaques, séries primárias     |
| `brand-orange-soft`   | `#FFD8A8` | hovers, badges informativos           |
| `brand-navy`          | `#003049` | header, texto principal, séries meta  |
| `brand-navy-soft`     | `#27425C` | texto secundário, bordas              |
| `brand-white`         | `#FFFFFF` | fundo principal                       |
| `brand-cream`         | `#F8F5F0` | fundo de cards / superfícies          |

Estados de KR: no alvo = `brand-navy`, atenção = `brand-orange`, risco = `#C1121F` (vermelho derivado, usar com parcimônia). Não introduzir outras cores sem atualizar este documento.

## Estrutura de pastas

```
gerencia/
├── scripts/
│   └── postbuild.mjs       # copia dist/index.html → dist/gerencia.html
├── src/
│   ├── app/
│   │   └── AppShell.tsx    # layout raiz, Toaster, Banner, módulo ativo
│   ├── db/
│   │   ├── schema.ts       # tabelas Dexie + versões/migrations
│   │   ├── client.ts       # instância única do Dexie
│   │   ├── backup.ts       # buildBackup / parseBackup / restoreBackup + Zod
│   │   ├── backupStore.ts  # zustand: lastExportAt (localStorage)
│   │   ├── seed.ts         # seedDevData / resetDb (apenas dev)
│   │   └── devConsole.ts   # expõe window.gerencia em dev (tree-shaken em prod)
│   ├── modules/
│   │   └── okr/
│   │       ├── pages/      # OkrPage, KeyResultPage
│   │       ├── components/ # ObjectiveCard, KrCard, FinopsConsolidated,
│   │       │               # MonthlyGrid, MonthCellInput, Sparkline,
│   │       │               # ForecastSummary, ForecastChart,
│   │       │               # ObjectiveFormModal, KeyResultFormModal,
│   │       │               # KeyResultRow
│   │       ├── hooks/      # useObjectives, useKeyResults, useActuals,
│   │       │               # useYearOverview
│   │       ├── lib/        # money, status, forecast, consolidated (todos com .test.ts)
│   │       └── repo.ts     # CRUD isolado (única porta para o Dexie deste módulo)
│   ├── ui/                 # Button, Modal, Field, Input, Select,
│   │                       # Sidebar, Header, BackupActions, BackupBanner
│   └── styles/
│       └── index.css       # @import "tailwindcss" + @theme com a paleta
├── PLANO.md
└── especificacao.md
```

Cada módulo de negócio (OKR, futuros) é uma pasta isolada em `src/modules/`. Adicionar módulo = criar a pasta + tabelas no `schema.ts` (bump de versão) + registrar no router. **Nunca** cruzar imports entre módulos — se precisar, extrair para `ui/` ou `db/`.

## Modelo de dados (módulo OKR — Dexie)

```ts
// src/db/schema.ts
db.version(1).stores({
  // Índices declarados, não o schema completo de campos.
  objectives:    "++id, year, owner",
  keyResults:    "++id, objectiveId, krType",
  actualEntries: "++id, [keyResultId+periodYear+periodMonth], keyResultId",
});
```

Forma dos registros:

```ts
type Objective    = { id?: number; title: string; year: number; owner: string; createdAt: string };
type KrType       = "finops_aws" | "finops_mainframe" | "custom";
type Direction    = "decrease" | "increase";
type KeyResult    = {
  id?: number;
  objectiveId: number;
  title: string;
  krType: KrType;
  unit: string;                // "BRL" por padrão
  direction: Direction;        // "decrease" para FinOps
  baselineValue: number;       // gasto do ano passado, em centavos
  baselineYear: number;
  targetValue: number;         // onde quero chegar, em centavos
  fyfValue: number;            // Full Year Forecast atual, em centavos
};
type ActualEntry  = {
  id?: number;
  keyResultId: number;
  periodYear: number;
  periodMonth: number;         // 1..12
  value: number;               // realizado do mês, em centavos
  note?: string;
  createdAt: string;
};
```

`baselineValue` = gasto do ano passado. `targetValue` = meta. `fyfValue` = FYF. `actualEntries` = realizados mensais (1 por mês por KR, garantido pelo índice composto `[keyResultId+periodYear+periodMonth]`).

### Lógica de status (calculada a partir dos dados crus)

Para um KR com `direction='decrease'` e `n` meses já lançados no ano corrente:
- `runRate = soma(actuals YTD) / n × 12`
- `gap = runRate - targetValue`
- Status:
  - `gap ≤ 0` → **no alvo** (navy)
  - `0 < gap ≤ 5% × target` → **atenção** (orange)
  - `gap > 5% × target` → **risco** (vermelho)

Para `direction='increase'` inverter os sinais. Toda essa lógica fica em `src/modules/okr/lib/forecast.ts` com testes unitários — não duplicar em componentes.

## Backup e restauração

Não dá pra confiar só no IndexedDB (limpeza de "dados de site" no Edge apaga tudo). Por isso:

- Botão **"Exportar JSON"** que baixa `gerencia-backup-YYYY-MM-DD.json` com o conteúdo de todas as tabelas.
- Botão **"Importar JSON"** que faz upload e substitui (com confirmação) o banco atual.
- Onde guardar o JSON: OneDrive corporativo / pasta versionada — fica a critério do usuário.
- Recomendação documentada no app: exportar ao menos 1× por semana.

## Padrões de código

- TypeScript estrito (`"strict": true`, `noUncheckedIndexedAccess`).
- Componentes funcionais; sem `default export` exceto em páginas de rota.
- Datas: internamente `{ year, month }` ou ISO `YYYY-MM`; `Date` só nas bordas.
- Dinheiro: **sempre** em centavos (`number` inteiro) no Dexie; formatar só na borda da UI com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- Acesso ao banco passa pelo `repo.ts` do módulo. Componentes não chamam Dexie diretamente.
- Migrations Dexie são append-only (`db.version(2).stores(...).upgrade(...)`), nunca editar versão já publicada.

## Comandos de desenvolvimento

```powershell
npm install                 # primeira vez (na máquina de dev, não na de uso)
npm run dev                 # vite dev server (apenas para desenvolvimento)
npm run build               # gera dist/index.html + dist/gerencia.html
npm run test                # vitest (rodar uma vez: npx vitest run)
npm run typecheck           # tsc --noEmit
```

ESLint/Prettier ainda não foram configurados — possível polimento futuro. Por ora, o `noUnusedLocals/Parameters` do TS pega a maior parte do lixo.

## Como o usuário final usa o app

1. Recebe (ou copia para uma pasta no OneDrive) o arquivo **`dist/gerencia.html`** gerado pelo `npm run build`.
2. Abre com duplo-clique → abre no Edge.
3. Tudo funciona offline. Os dados ficam no IndexedDB do Edge, vinculados ao caminho do arquivo.
4. Manter o `.html` sempre na mesma pasta (mover o arquivo pode trocar a "origem" do IndexedDB e desconectar o app dos dados).
5. Backup periódico via botão "Exportar JSON".

Opcional (não obrigatório): no Edge, **"⋯ → Aplicativos → Instalar este site como aplicativo"** cria atalho com ícone — visualmente fica como app desktop, mas continua sendo o `.html` rodando no Edge.

## Roadmap de módulos (após OKR)

Não implementar ainda — listados para guiar decisões de arquitetura:
1. **1:1** — agenda e notas de reuniões individuais.
2. **Roadmap** — épicos e marcos por trimestre.
3. **Riscos** — catálogo de riscos com probabilidade × impacto.
4. **Indicadores operacionais** — incidentes, capacity, etc.

Toda decisão estrutural deve considerar "isso continua simples quando tivermos 4–5 módulos no mesmo `.html`?".
