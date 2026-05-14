import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/client';
import type { ActualEntry, KeyResult, Objective } from '@/db/schema';

export type YearOverview = {
  objectives: Objective[];
  krs: KeyResult[];
  /** Mapa rápido objectiveId → objective. */
  objectivesById: Record<number, Objective>;
  /** Mapa rápido keyResultId → lista de actuals daquele ano. */
  actualsByKr: Record<number, ActualEntry[]>;
};

const EMPTY: YearOverview = {
  objectives: [],
  krs: [],
  objectivesById: {},
  actualsByKr: {},
};

export function useYearOverview(year: number): YearOverview {
  const data = useLiveQuery(async () => {
    const objectives = await db.objectives.where('year').equals(year).sortBy('title');
    if (objectives.length === 0) return EMPTY;

    const objectiveIds = objectives
      .map((o) => o.id)
      .filter((v): v is number => v != null);

    const krs = await db.keyResults
      .where('objectiveId')
      .anyOf(objectiveIds)
      .sortBy('title');

    const krIds = krs.map((k) => k.id).filter((v): v is number => v != null);

    const actuals =
      krIds.length === 0
        ? []
        : await db.actualEntries.where('keyResultId').anyOf(krIds).toArray();

    const actualsByKr: Record<number, ActualEntry[]> = {};
    for (const a of actuals) {
      if (a.periodYear !== year) continue;
      if (!actualsByKr[a.keyResultId]) actualsByKr[a.keyResultId] = [];
      actualsByKr[a.keyResultId]!.push(a);
    }

    const objectivesById: Record<number, Objective> = {};
    for (const o of objectives) {
      if (o.id != null) objectivesById[o.id] = o;
    }

    return { objectives, krs, objectivesById, actualsByKr };
  }, [year]);

  return data ?? EMPTY;
}
