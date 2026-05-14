import Dexie, { type Table } from 'dexie';

export type Objective = {
  id?: number;
  title: string;
  year: number;
  owner: string;
  createdAt: string;
};

export type KrType = 'finops_aws' | 'finops_mainframe' | 'custom';
export type Direction = 'decrease' | 'increase';

export type KeyResult = {
  id?: number;
  objectiveId: number;
  title: string;
  krType: KrType;
  unit: string;
  direction: Direction;
  baselineValue: number;
  baselineYear: number;
  targetValue: number;
  fyfValue: number;
  /** Valor orçado anual (em centésimos da unidade). Opcional — KRs antigos podem não ter. */
  budgetValue?: number;
  /**
   * Overrides opcionais de meta por mês. Chave = "1".."12" (string p/ serializar
   * limpo em JSON). Valor em centésimos da unidade. Quando ausente, usa
   * `targetValue / 12` como default.
   */
  monthlyTargets?: Record<string, number>;
};

export type ActualItem = {
  /** ID local, estável para reordenar/remover (não é a PK do registro). */
  id: string;
  name: string;
  value: number;
  note?: string;
};

export type ActualEntry = {
  id?: number;
  keyResultId: number;
  periodYear: number;
  periodMonth: number;
  /**
   * Total realizado do mês (em centésimos da unidade do KR). Quando `items` está
   * presente, este valor é sempre igual à soma de `items[].value`.
   */
  value: number;
  /** Observação geral do lançamento (legado v1; novos lançamentos usam itens). */
  note?: string;
  /** Quebra do realizado em itens nomeados. Quando presente, `value` = soma. */
  items?: ActualItem[];
  createdAt: string;
};

export class GerenciaDB extends Dexie {
  objectives!: Table<Objective, number>;
  keyResults!: Table<KeyResult, number>;
  actualEntries!: Table<ActualEntry, number>;

  constructor() {
    super('gerencia');
    this.version(1).stores({
      objectives: '++id, year, owner',
      keyResults: '++id, objectiveId, krType',
      actualEntries: '++id, &[keyResultId+periodYear+periodMonth], keyResultId',
    });
  }
}
