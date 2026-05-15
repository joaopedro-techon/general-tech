import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from './client';
import { buildBackup, parseBackup, restoreBackup } from './backup';
import {
  upsertActual,
  upsertKeyResult,
  upsertObjective,
} from '@/modules/okr/repo';
import { upsertTask } from '@/modules/okr/tasks/repo';

beforeEach(async () => {
  await db.transaction(
    'rw',
    [db.objectives, db.keyResults, db.actualEntries, db.tasks, db.taskKrs],
    async () => {
      await db.objectives.clear();
      await db.keyResults.clear();
      await db.actualEntries.clear();
      await db.tasks.clear();
      await db.taskKrs.clear();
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
    expect(backup.version).toBe(2);
    expect(backup.objectives).toHaveLength(1);
    expect(backup.keyResults).toHaveLength(1);
    expect(backup.actualEntries).toHaveLength(1);
    expect(backup.tasks).toEqual([]);
    expect(backup.taskKrs).toEqual([]);

    // Limpa
    await db.transaction(
      'rw',
      [db.objectives, db.keyResults, db.actualEntries, db.tasks, db.taskKrs],
      async () => {
        await db.objectives.clear();
        await db.keyResults.clear();
        await db.actualEntries.clear();
        await db.tasks.clear();
        await db.taskKrs.clear();
      },
    );
    expect(await db.objectives.count()).toBe(0);

    // Roundtrip via string (simula upload de arquivo)
    const parsed = parseBackup(JSON.stringify(backup));
    const summary = await restoreBackup(parsed);
    expect(summary).toEqual({
      objectives: 1,
      keyResults: 1,
      actualEntries: 1,
      tasks: 0,
      taskKrLinks: 0,
    });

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

describe('backup — tasks e links (v2)', () => {
  it('roundtrip preserva tarefas, vínculos e expectedSaving por link', async () => {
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
    await upsertTask({
      name: 'Reservar EC2',
      owner: 'Pedro',
      description: 'comprar RIs',
      startDate: '2026-01-15',
      dueDate: '2026-03-31',
      krLinks: [{ keyResultId: krId, expectedSaving: 12_000_00 }],
    });

    const backup = await buildBackup();
    expect(backup.tasks).toHaveLength(1);
    expect(backup.taskKrs).toHaveLength(1);

    await db.transaction(
      'rw',
      [db.objectives, db.keyResults, db.actualEntries, db.tasks, db.taskKrs],
      async () => {
        await db.tasks.clear();
        await db.taskKrs.clear();
      },
    );
    expect(await db.tasks.count()).toBe(0);

    const parsed = parseBackup(JSON.stringify(backup));
    const summary = await restoreBackup(parsed);
    expect(summary.tasks).toBe(1);
    expect(summary.taskKrLinks).toBe(1);

    const tasks = await db.tasks.toArray();
    expect(tasks[0]?.name).toBe('Reservar EC2');
    expect(tasks[0]?.description).toBe('comprar RIs');
    expect(tasks[0]?.dueDate).toBe('2026-03-31');

    const links = await db.taskKrs.toArray();
    expect(links[0]?.expectedSaving).toBe(12_000_00);
    expect(links[0]?.keyResultId).toBe(krId);
  });

  it('roundtrip preserva cancelamento com motivo', async () => {
    await upsertTask({
      name: 'Estudar reservas',
      owner: 'Pedro',
      cancelledAt: '2026-04-10',
      cancelReason: 'Time decidiu adiar pra Q3',
    });
    const backup = await buildBackup();
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.tasks[0]).toMatchObject({
      cancelledAt: '2026-04-10',
      cancelReason: 'Time decidiu adiar pra Q3',
    });
  });
});

describe('backup — retrocompat v1', () => {
  it('aceita arquivo v1 (sem tasks/taskKrs) e restaura com tasks vazias', async () => {
    const v1 = {
      version: 1,
      exportedAt: '2026-01-15T00:00:00.000Z',
      objectives: [
        {
          id: 1,
          title: 'Reduzir AWS',
          year: 2026,
          owner: 'Pedro',
          createdAt: '2026-01-01',
        },
      ],
      keyResults: [
        {
          id: 1,
          objectiveId: 1,
          title: 'KR',
          krType: 'finops_aws',
          unit: 'BRL',
          direction: 'decrease',
          baselineValue: 100_00,
          baselineYear: 2025,
          targetValue: 80_00,
          fyfValue: 90_00,
        },
      ],
      actualEntries: [],
    };
    const parsed = parseBackup(JSON.stringify(v1));
    expect(parsed.version).toBe(2);
    expect(parsed.tasks).toEqual([]);
    expect(parsed.taskKrs).toEqual([]);

    const summary = await restoreBackup(parsed);
    expect(summary).toEqual({
      objectives: 1,
      keyResults: 1,
      actualEntries: 0,
      tasks: 0,
      taskKrLinks: 0,
    });
    expect(await db.objectives.count()).toBe(1);
    expect(await db.tasks.count()).toBe(0);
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

  it('rejeita arquivo v2 sem campo tasks', () => {
    expect(() =>
      parseBackup(
        JSON.stringify({
          version: 2,
          exportedAt: '2026-05-13',
          objectives: [],
          keyResults: [],
          actualEntries: [],
          // tasks ausente
          taskKrs: [],
        }),
      ),
    ).toThrow();
  });

  it('rejeita JSON malformado', () => {
    expect(() => parseBackup('{ not json')).toThrow();
  });
});
