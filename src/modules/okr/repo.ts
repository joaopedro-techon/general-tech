import { db } from '@/db/client';
import type {
  ActualEntry,
  Direction,
  KeyResult,
  KrType,
  Objective,
} from '@/db/schema';

export type ObjectiveInput = {
  id?: number;
  title: string;
  year: number;
  owner: string;
};

export type KeyResultInput = {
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

export type ActualEntryInput = {
  keyResultId: number;
  periodYear: number;
  periodMonth: number;
  value: number;
  note?: string;
};

// ───────────────── Objectives ─────────────────

export async function listObjectives(year: number): Promise<Objective[]> {
  return db.objectives.where('year').equals(year).sortBy('title');
}

export async function getObjective(id: number): Promise<Objective | undefined> {
  return db.objectives.get(id);
}

export async function upsertObjective(input: ObjectiveInput): Promise<number> {
  const { id, ...rest } = input;
  if (id != null) {
    await db.objectives.update(id, rest);
    return id;
  }
  return db.objectives.add({ ...rest, createdAt: new Date().toISOString() });
}

export async function deleteObjective(id: number): Promise<void> {
  await db.transaction(
    'rw',
    db.objectives,
    db.keyResults,
    db.actualEntries,
    async () => {
      const krIds = (
        await db.keyResults.where('objectiveId').equals(id).toArray()
      )
        .map((k) => k.id)
        .filter((v): v is number => v != null);

      if (krIds.length > 0) {
        await db.actualEntries.where('keyResultId').anyOf(krIds).delete();
        await db.keyResults.bulkDelete(krIds);
      }
      await db.objectives.delete(id);
    },
  );
}

// ───────────────── Key Results ─────────────────

export async function listKeyResults(objectiveId: number): Promise<KeyResult[]> {
  return db.keyResults.where('objectiveId').equals(objectiveId).sortBy('title');
}

export async function getKeyResult(id: number): Promise<KeyResult | undefined> {
  return db.keyResults.get(id);
}

export async function upsertKeyResult(input: KeyResultInput): Promise<number> {
  const { id, ...rest } = input;
  if (id != null) {
    await db.keyResults.update(id, rest);
    return id;
  }
  return db.keyResults.add(rest);
}

export async function deleteKeyResult(id: number): Promise<void> {
  await db.transaction('rw', db.keyResults, db.actualEntries, async () => {
    await db.actualEntries.where('keyResultId').equals(id).delete();
    await db.keyResults.delete(id);
  });
}

// ───────────────── Actual Entries ─────────────────

export async function listActuals(
  keyResultId: number,
  year: number,
): Promise<ActualEntry[]> {
  const entries = await db.actualEntries
    .where('keyResultId')
    .equals(keyResultId)
    .toArray();
  return entries
    .filter((e) => e.periodYear === year)
    .sort((a, b) => a.periodMonth - b.periodMonth);
}

/**
 * UPSERT por (keyResultId, periodYear, periodMonth). Mantém no máximo
 * uma entrada por KR/mês — garantido pelo índice composto único no schema.
 */
export async function upsertActual(input: ActualEntryInput): Promise<number> {
  return db.transaction('rw', db.actualEntries, async () => {
    const existing = await db.actualEntries
      .where('[keyResultId+periodYear+periodMonth]')
      .equals([input.keyResultId, input.periodYear, input.periodMonth])
      .first();

    if (existing?.id != null) {
      await db.actualEntries.update(existing.id, {
        value: input.value,
        note: input.note,
      });
      return existing.id;
    }
    return db.actualEntries.add({
      ...input,
      createdAt: new Date().toISOString(),
    });
  });
}

export async function deleteActual(id: number): Promise<void> {
  await db.actualEntries.delete(id);
}
