import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/client';
import {
  deleteKeyResult,
  deleteObjective,
  upsertKeyResult,
  upsertObjective,
} from '../repo';
import {
  deleteTask,
  getTask,
  listTaskKrs,
  listTasks,
  setTaskKrLinks,
  upsertTask,
  type TaskInput,
} from './repo';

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

function baseTask(over: Partial<TaskInput> = {}): TaskInput {
  return {
    name: 'Reservar instâncias EC2',
    owner: 'Pedro',
    ...over,
  };
}

async function makeKr(title = 'KR') {
  const objId = await upsertObjective({ title: 'O ' + title, year: 2026, owner: 'x' });
  return upsertKeyResult({
    objectiveId: objId,
    title,
    krType: 'finops_aws',
    unit: 'BRL',
    direction: 'decrease',
    baselineValue: 100_000_00,
    baselineYear: 2025,
    targetValue: 80_000_00,
    fyfValue: 90_000_00,
  });
}

describe('tasks/repo — CRUD básico', () => {
  it('cria, lê, atualiza e deleta', async () => {
    const id = await upsertTask(baseTask());
    const t = await getTask(id);
    expect(t).toMatchObject({ id, name: 'Reservar instâncias EC2', owner: 'Pedro' });
    expect(t?.createdAt).toBeTruthy();

    await upsertTask({ id, name: 'Reservar EC2 + RDS', owner: 'Pedro' });
    expect((await getTask(id))?.name).toBe('Reservar EC2 + RDS');

    await deleteTask(id);
    expect(await getTask(id)).toBeUndefined();
  });

  it('listTasks devolve mais recentes primeiro', async () => {
    const id1 = await upsertTask(baseTask({ name: 'A' }));
    await new Promise((r) => setTimeout(r, 5));
    const id2 = await upsertTask(baseTask({ name: 'B' }));
    const list = await listTasks();
    expect(list.map((t) => t.id)).toEqual([id2, id1]);
  });

  it('permite criar tarefa sem KR vinculado', async () => {
    const id = await upsertTask(baseTask());
    expect(await listTaskKrs(id)).toEqual([]);
  });

  it('preserva createdAt em updates', async () => {
    const id = await upsertTask(baseTask());
    const original = (await getTask(id))?.createdAt;
    await new Promise((r) => setTimeout(r, 5));
    await upsertTask({ id, name: 'Mudou', owner: 'p' });
    expect((await getTask(id))?.createdAt).toBe(original);
  });

  it('persiste datas, descrição, cancelamento e responsável', async () => {
    const id = await upsertTask({
      name: 'X',
      owner: 'Pedro',
      description: 'detalhes',
      startDate: '2026-01-15',
      dueDate: '2026-03-31',
      completedAt: '2026-03-20',
    });
    const t = await getTask(id);
    expect(t).toMatchObject({
      description: 'detalhes',
      startDate: '2026-01-15',
      dueDate: '2026-03-31',
      completedAt: '2026-03-20',
    });
  });
});

describe('tasks/repo — links (M:N)', () => {
  it('vincula task a um ou mais KRs com saving por link', async () => {
    const krA = await makeKr('A');
    const krB = await makeKr('B');
    const taskId = await upsertTask({
      ...baseTask(),
      krLinks: [
        { keyResultId: krA, expectedSaving: 50_000_00 },
        { keyResultId: krB, expectedSaving: 30_000_00 },
      ],
    });
    const links = await listTaskKrs(taskId);
    expect(links).toHaveLength(2);
    const byKr = Object.fromEntries(links.map((l) => [l.keyResultId, l.expectedSaving]));
    expect(byKr[krA]).toBe(50_000_00);
    expect(byKr[krB]).toBe(30_000_00);
  });

  it('upsert com krLinks substitui o conjunto de links', async () => {
    const krA = await makeKr('A');
    const krB = await makeKr('B');
    const taskId = await upsertTask({
      ...baseTask(),
      krLinks: [{ keyResultId: krA, expectedSaving: 100 }],
    });
    await upsertTask({
      id: taskId,
      name: 'X',
      owner: 'p',
      krLinks: [{ keyResultId: krB, expectedSaving: 200 }],
    });
    const links = await listTaskKrs(taskId);
    expect(links).toHaveLength(1);
    expect(links[0]?.keyResultId).toBe(krB);
    expect(links[0]?.expectedSaving).toBe(200);
  });

  it('upsert sem krLinks (omitido) preserva links existentes', async () => {
    const krA = await makeKr('A');
    const taskId = await upsertTask({
      ...baseTask(),
      krLinks: [{ keyResultId: krA }],
    });
    await upsertTask({ id: taskId, name: 'Y', owner: 'p' });
    expect(await listTaskKrs(taskId)).toHaveLength(1);
  });

  it('upsert com krLinks=[] limpa todos os links', async () => {
    const krA = await makeKr('A');
    const taskId = await upsertTask({
      ...baseTask(),
      krLinks: [{ keyResultId: krA }],
    });
    await upsertTask({ id: taskId, name: 'Z', owner: 'p', krLinks: [] });
    expect(await listTaskKrs(taskId)).toEqual([]);
  });

  it('setTaskKrLinks substitui o conjunto atual', async () => {
    const krA = await makeKr('A');
    const krB = await makeKr('B');
    const taskId = await upsertTask({
      ...baseTask(),
      krLinks: [{ keyResultId: krA }],
    });
    await setTaskKrLinks(taskId, [
      { keyResultId: krA, expectedSaving: 1 },
      { keyResultId: krB, expectedSaving: 2 },
    ]);
    expect(await listTaskKrs(taskId)).toHaveLength(2);

    await setTaskKrLinks(taskId, []);
    expect(await listTaskKrs(taskId)).toEqual([]);
  });

  it('deleteTask remove links junto', async () => {
    const krA = await makeKr('A');
    const taskId = await upsertTask({
      ...baseTask(),
      krLinks: [{ keyResultId: krA }],
    });
    await deleteTask(taskId);
    expect(await db.taskKrs.count()).toBe(0);
  });
});

describe('tasks/repo — cascade dos KRs', () => {
  it('deletar KR remove apenas o link daquele KR (task sobrevive)', async () => {
    const krA = await makeKr('A');
    const krB = await makeKr('B');
    const taskId = await upsertTask({
      ...baseTask(),
      krLinks: [{ keyResultId: krA }, { keyResultId: krB }],
    });

    await deleteKeyResult(krA);

    expect(await getTask(taskId)).toBeDefined();
    const links = await listTaskKrs(taskId);
    expect(links.map((l) => l.keyResultId)).toEqual([krB]);
  });

  it('deletar objetivo remove links de todos os KRs filhos (task sobrevive sem links)', async () => {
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
    const taskId = await upsertTask({
      ...baseTask(),
      krLinks: [{ keyResultId: krId, expectedSaving: 10 }],
    });

    await deleteObjective(objId);

    expect(await getTask(taskId)).toBeDefined();
    expect(await listTaskKrs(taskId)).toEqual([]);
  });
});
