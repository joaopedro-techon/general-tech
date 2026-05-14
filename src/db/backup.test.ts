import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from './client';
import { buildBackup, parseBackup, restoreBackup } from './backup';
import {
  upsertActual,
  upsertKeyResult,
  upsertObjective,
} from '@/modules/okr/repo';

beforeEach(async () => {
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
});

afterEach(async () => {
  await db.close();
  await db.open();
});

describe('backup — roundtrip', () => {
  it('export → reset → import preserva dados', async () => {
    const objId = await upsertObjective({ title: 'O', year: 2026, owner: 'x' });
    const krId = await upsertKeyResult({
      objectiveId: objId,
      title: 'KR AWS',
      krType: 'finops_aws',
      unit: 'BRL',
      direction: 'decrease',
      baselineValue: 100_00,
      baselineYear: 2025,
      targetValue: 80_00,
      fyfValue: 90_00,
    });
    await upsertActual({ keyResultId: krId, periodYear: 2026, periodMonth: 5, value: 7_00 });

    const backup = await buildBackup();
    expect(backup.version).toBe(1);
    expect(backup.objectives).toHaveLength(1);
    expect(backup.keyResults).toHaveLength(1);
    expect(backup.actualEntries).toHaveLength(1);

    // Limpa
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
    expect(await db.objectives.count()).toBe(0);

    // Roundtrip via string (simula upload de arquivo)
    const parsed = parseBackup(JSON.stringify(backup));
    const summary = await restoreBackup(parsed);
    expect(summary).toEqual({ objectives: 1, keyResults: 1, actualEntries: 1 });

    const restored = await db.actualEntries.toArray();
    expect(restored[0]?.value).toBe(7_00);
  });
});

describe('backup — items dentro de actualEntries', () => {
  it('roundtrip preserva items[] com nome/valor/observação', async () => {
    const objId = await upsertObjective({ title: 'O', year: 2026, owner: 'x' });
    const krId = await upsertKeyResult({
      objectiveId: objId,
      title: 'KR',
      krType: 'finops_aws',
      unit: 'BRL',
      direction: 'decrease',
      baselineValue: 100_00,
      baselineYear: 2025,
      targetValue: 80_00,
      fyfValue: 90_00,
    });
    await upsertActual({
      keyResultId: krId,
      periodYear: 2026,
      periodMonth: 1,
      value: 30_00,
      items: [
        { id: 'a', name: 'EC2', value: 20_00, note: 'reserva' },
        { id: 'b', name: 'S3', value: 10_00 },
      ],
    });

    const backup = await buildBackup();
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.actualEntries[0]?.items).toEqual([
      { id: 'a', name: 'EC2', value: 20_00, note: 'reserva' },
      { id: 'b', name: 'S3', value: 10_00 },
    ]);
    expect(parsed.actualEntries[0]?.value).toBe(30_00);
  });
});

describe('backup — parseBackup validação', () => {
  it('rejeita versão inválida', () => {
    expect(() =>
      parseBackup(
        JSON.stringify({
          version: 99,
          exportedAt: '2026-05-13',
          objectives: [],
          keyResults: [],
          actualEntries: [],
        }),
      ),
    ).toThrow();
  });

  it('rejeita mês inválido em actualEntries', () => {
    expect(() =>
      parseBackup(
        JSON.stringify({
          version: 1,
          exportedAt: '2026-05-13',
          objectives: [],
          keyResults: [],
          actualEntries: [
            {
              keyResultId: 1,
              periodYear: 2026,
              periodMonth: 13,
              value: 100,
              createdAt: '2026-05-13',
            },
          ],
        }),
      ),
    ).toThrow();
  });

  it('rejeita JSON malformado', () => {
    expect(() => parseBackup('{ not json')).toThrow();
  });
});
