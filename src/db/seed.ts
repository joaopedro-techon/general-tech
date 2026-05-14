import { db } from './client';
import {
  upsertActual,
  upsertKeyResult,
  upsertObjective,
} from '@/modules/okr/repo';

/**
 * Popula o banco com dados de exemplo (1 objetivo FinOps + 1 KR AWS + 3 meses
 * de actuals). Idempotente: se já houver dados, não faz nada.
 *
 * Valores monetários em centavos (R$ 1.000.000,00 = 100_000_000).
 */
export async function seedDevData(): Promise<{ seeded: boolean }> {
  const existingCount = await db.objectives.count();
  if (existingCount > 0) return { seeded: false };

  const year = new Date().getFullYear();

  const objectiveId = await upsertObjective({
    title: 'Reduzir custo de infraestrutura',
    year,
    owner: 'Gestor',
  });

  const krId = await upsertKeyResult({
    objectiveId,
    title: 'FinOps AWS — reduzir gasto anual',
    krType: 'finops_aws',
    unit: 'BRL',
    direction: 'decrease',
    baselineValue: 1_200_000_00, // R$ 1.200.000,00
    baselineYear: year - 1,
    targetValue: 1_000_000_00, // R$ 1.000.000,00
    fyfValue: 1_080_000_00, // R$ 1.080.000,00
  });

  await upsertActual({
    keyResultId: krId,
    periodYear: year,
    periodMonth: 1,
    value: 95_000_00,
  });
  await upsertActual({
    keyResultId: krId,
    periodYear: year,
    periodMonth: 2,
    value: 92_000_00,
  });
  await upsertActual({
    keyResultId: krId,
    periodYear: year,
    periodMonth: 3,
    value: 90_000_00,
  });

  return { seeded: true };
}

export async function resetDb(): Promise<void> {
  await db.transaction(
    'rw',
    db.objectives,
    db.keyResults,
    db.actualEntries,
    async () => {
      await db.objectives.clear();
      await db.keyResults.clear();
      await db.actualEntries.clear();
    },
  );
}
