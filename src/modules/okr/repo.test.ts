import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/client';
import {
  deleteKeyResult,
  deleteObjective,
  listActuals,
  listKeyResults,
  listObjectives,
  upsertActual,
  upsertKeyResult,
  upsertObjective,
} from './repo';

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

describe('okr/repo — objectives', () => {
  it('cria, lê, atualiza e deleta um objetivo', async () => {
    const id = await upsertObjective({ title: 'Reduzir AWS', year: 2026, owner: 'Pedro' });
    const list = await listObjectives(2026);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id, title: 'Reduzir AWS', owner: 'Pedro' });

    await upsertObjective({ id, title: 'Reduzir custos cloud', year: 2026, owner: 'Pedro' });
    const updated = await listObjectives(2026);
    expect(updated[0]?.title).toBe('Reduzir custos cloud');

    await deleteObjective(id);
    expect(await listObjectives(2026)).toHaveLength(0);
  });

  it('filtra por ano', async () => {
    await upsertObjective({ title: 'A', year: 2025, owner: 'x' });
    await upsertObjective({ title: 'B', year: 2026, owner: 'x' });
    expect(await listObjectives(2025)).toHaveLength(1);
    expect(await listObjectives(2026)).toHaveLength(1);
  });
});

describe('okr/repo — key results', () => {
  it('vincula KRs ao objetivo e lista por objectiveId', async () => {
    const objId = await upsertObjective({ title: 'O', year: 2026, owner: 'x' });
    await upsertKeyResult({
      objectiveId: objId,
      title: 'KR AWS',
      krType: 'finops_aws',
      unit: 'BRL',
      direction: 'decrease',
      baselineValue: 100_000_00,
      baselineYear: 2025,
      targetValue: 80_000_00,
      fyfValue: 90_000_00,
    });
    const krs = await listKeyResults(objId);
    expect(krs).toHaveLength(1);
    expect(krs[0]?.krType).toBe('finops_aws');
  });

  it('cascade: deletar objetivo apaga seus KRs e actuals', async () => {
    const objId = await upsertObjective({ title: 'O', year: 2026, owner: 'x' });
    const krId = await upsertKeyResult({
      objectiveId: objId,
      title: 'KR',
      krType: 'custom',
      unit: 'BRL',
      direction: 'decrease',
      baselineValue: 100,
      baselineYear: 2025,
      targetValue: 80,
      fyfValue: 90,
    });
    await upsertActual({ keyResultId: krId, periodYear: 2026, periodMonth: 1, value: 7 });

    await deleteObjective(objId);
    expect(await db.keyResults.count()).toBe(0);
    expect(await db.actualEntries.count()).toBe(0);
  });

  it('cascade: deletar KR apaga seus actuals', async () => {
    const objId = await upsertObjective({ title: 'O', year: 2026, owner: 'x' });
    const krId = await upsertKeyResult({
      objectiveId: objId,
      title: 'KR',
      krType: 'custom',
      unit: 'BRL',
      direction: 'decrease',
      baselineValue: 100,
      baselineYear: 2025,
      targetValue: 80,
      fyfValue: 90,
    });
    await upsertActual({ keyResultId: krId, periodYear: 2026, periodMonth: 1, value: 7 });
    await upsertActual({ keyResultId: krId, periodYear: 2026, periodMonth: 2, value: 8 });

    await deleteKeyResult(krId);
    expect(await db.actualEntries.count()).toBe(0);
  });
});

describe('okr/repo — actual entries', () => {
  async function fixtures() {
    const objId = await upsertObjective({ title: 'O', year: 2026, owner: 'x' });
    const krId = await upsertKeyResult({
      objectiveId: objId,
      title: 'KR',
      krType: 'finops_aws',
      unit: 'BRL',
      direction: 'decrease',
      baselineValue: 100,
      baselineYear: 2025,
      targetValue: 80,
      fyfValue: 90,
    });
    return { krId };
  }

  it('upsert: insere se não existe e atualiza se existe (mesmo KR/ano/mês)', async () => {
    const { krId } = await fixtures();
    const id1 = await upsertActual({ keyResultId: krId, periodYear: 2026, periodMonth: 5, value: 100 });
    const id2 = await upsertActual({ keyResultId: krId, periodYear: 2026, periodMonth: 5, value: 200 });
    expect(id1).toBe(id2);

    const list = await listActuals(krId, 2026);
    expect(list).toHaveLength(1);
    expect(list[0]?.value).toBe(200);
  });

  it('upsert: items[] persistem e podem ser substituídos/limpos', async () => {
    const { krId } = await fixtures();

    // Cria com 2 itens
    await upsertActual({
      keyResultId: krId,
      periodYear: 2026,
      periodMonth: 7,
      value: 100,
      items: [
        { id: 'a', name: 'X', value: 60 },
        { id: 'b', name: 'Y', value: 40, note: 'extra' },
      ],
    });
    let entry = (await listActuals(krId, 2026))[0];
    expect(entry?.items).toHaveLength(2);
    expect(entry?.items?.[1]?.note).toBe('extra');

    // Atualiza substituindo items
    await upsertActual({
      keyResultId: krId,
      periodYear: 2026,
      periodMonth: 7,
      value: 50,
      items: [{ id: 'c', name: 'Z', value: 50 }],
    });
    entry = (await listActuals(krId, 2026))[0];
    expect(entry?.items).toHaveLength(1);
    expect(entry?.items?.[0]?.name).toBe('Z');

    // Limpa items passando undefined explicitamente
    await upsertActual({
      keyResultId: krId,
      periodYear: 2026,
      periodMonth: 7,
      value: 77,
      items: undefined,
    });
    entry = (await listActuals(krId, 2026))[0];
    expect(entry?.items).toBeUndefined();
    expect(entry?.value).toBe(77);
  });

  it('upsert: campos omitidos no input preservam o que está salvo', async () => {
    const { krId } = await fixtures();
    await upsertActual({
      keyResultId: krId,
      periodYear: 2026,
      periodMonth: 8,
      value: 100,
      note: 'nota original',
      items: [{ id: 'a', name: 'X', value: 100 }],
    });

    // Inline edit: só value (sem mencionar note nem items)
    await upsertActual({
      keyResultId: krId,
      periodYear: 2026,
      periodMonth: 8,
      value: 200,
    });

    const entry = (await listActuals(krId, 2026))[0];
    expect(entry?.value).toBe(200);
    expect(entry?.note).toBe('nota original');
    expect(entry?.items).toHaveLength(1);
  });

  it('lista ordenada por mês e filtrada por ano', async () => {
    const { krId } = await fixtures();
    await upsertActual({ keyResultId: krId, periodYear: 2026, periodMonth: 3, value: 30 });
    await upsertActual({ keyResultId: krId, periodYear: 2026, periodMonth: 1, value: 10 });
    await upsertActual({ keyResultId: krId, periodYear: 2025, periodMonth: 6, value: 99 });

    const list = await listActuals(krId, 2026);
    expect(list.map((e) => e.periodMonth)).toEqual([1, 3]);
    expect(list.map((e) => e.value)).toEqual([10, 30]);
  });
});
