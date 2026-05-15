import { db } from '@/db/client';
import type {
  ActualEntry,
  ActualItem,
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
  budgetValue?: number;
  monthlyTargets?: Record<string, number>;
};

export type ActualEntryInput = {
  keyResultId: number;
  periodYear: number;
  periodMonth: number;
  value: number;
  note?: string;
  items?: ActualItem[];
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
    db.taskKrs,
    async () => {
      const krIds = (
        await db.keyResults.where('objectiveId').equals(id).toArray()
      )
        .map((k) => k.id)
        .filter((v): v is number => v != null);

      if (krIds.length > 0) {
        await db.actualEntries.where('keyResultId').anyOf(krIds).delete();
        await db.taskKrs.where('keyResultId').anyOf(krIds).delete();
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
  await db.transaction(
    'rw',
    db.keyResults,
    db.actualEntries,
    db.taskKrs,
    async () => {
      await db.actualEntries.where('keyResultId').equals(id).delete();
      await db.taskKrs.where('keyResultId').equals(id).delete();
      await db.keyResults.delete(id);
    },
  );
}

/**
 * Define (ou limpa, com `cents == null`) a meta mensal de um KR. Salva apenas
 * o override; o default é `targetValue / 12` e fica implícito.
 */
export async function setMonthlyTarget(
  keyResultId: number,
  month: number,
  cents: number | null,
): Promise<void> {
  await db.transaction('rw', db.keyResults, async () => {
    const kr = await db.keyResults.get(keyResultId);
    if (!kr) return;
    const next: Record<string, number> = { ...(kr.monthlyTargets ?? {}) };
    const key = String(month);
    if (cents == null) {
      delete next[key];
    } else {
      next[key] = cents;
    }
    const monthlyTargets = Object.keys(next).length === 0 ? undefined : next;
    await db.keyResults.update(keyResultId, { monthlyTargets });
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
 *
 * Os campos `note` e `items` são atualizados apenas quando explicitamente
 * presentes no input (usa `in` para distinguir "omitido" de "undefined").
 * Passar `note: undefined` ou `items: undefined` remove o campo.
 */
export async function upsertActual(input: ActualEntryInput): Promise<number> {
  return db.transaction('rw', db.actualEntries, async () => {
    const existing = await db.actualEntries
      .where('[keyResultId+periodYear+periodMonth]')
      .equals([input.keyResultId, input.periodYear, input.periodMonth])
      .first();

    if (existing?.id != null) {
      const changes: Partial<ActualEntry> = { value: input.value };
      if ('note' in input) changes.note = input.note;
      if ('items' in input) changes.items = input.items;
      await db.actualEntries.update(existing.id, changes);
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
