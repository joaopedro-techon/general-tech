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
};

export type ActualEntry = {
  id?: number;
  keyResultId: number;
  periodYear: number;
  periodMonth: number;
  value: number;
  note?: string;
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
