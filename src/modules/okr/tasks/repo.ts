import { db } from '@/db/client';
import type { Task, TaskKr } from '@/db/schema';

export type KrLinkInput = {
  keyResultId: number;
  /** Em centavos, na unidade do KR daquele link. */
  expectedSaving?: number;
};

export type TaskInput = {
  id?: number;
  name: string;
  description?: string;
  startDate?: string;
  dueDate?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  owner: string;
  /**
   * Quando presente, substitui todos os vínculos atuais por este conjunto.
   * Passar `[]` limpa os vínculos. Omitir preserva os existentes.
   */
  krLinks?: KrLinkInput[];
};

// ───────────────── Tasks ─────────────────

export async function listTasks(): Promise<Task[]> {
  return db.tasks.orderBy('createdAt').reverse().toArray();
}

export async function getTask(id: number): Promise<Task | undefined> {
  return db.tasks.get(id);
}

export async function upsertTask(input: TaskInput): Promise<number> {
  return db.transaction('rw', db.tasks, db.taskKrs, async () => {
    const { id, krLinks, ...rest } = input;

    let taskId: number;
    if (id != null) {
      await db.tasks.update(id, rest);
      taskId = id;
    } else {
      taskId = await db.tasks.add({
        ...rest,
        createdAt: new Date().toISOString(),
      });
    }

    if (krLinks !== undefined) {
      await db.taskKrs.where('taskId').equals(taskId).delete();
      if (krLinks.length > 0) {
        await db.taskKrs.bulkAdd(
          krLinks.map((l) => ({
            taskId,
            keyResultId: l.keyResultId,
            expectedSaving: l.expectedSaving,
          })),
        );
      }
    }

    return taskId;
  });
}

export async function deleteTask(id: number): Promise<void> {
  await db.transaction('rw', db.tasks, db.taskKrs, async () => {
    await db.taskKrs.where('taskId').equals(id).delete();
    await db.tasks.delete(id);
  });
}

// ───────────────── Links ─────────────────

export async function listTaskKrs(taskId: number): Promise<TaskKr[]> {
  return db.taskKrs.where('taskId').equals(taskId).toArray();
}

export async function listAllTaskKrs(): Promise<TaskKr[]> {
  return db.taskKrs.toArray();
}

export async function setTaskKrLinks(
  taskId: number,
  links: KrLinkInput[],
): Promise<void> {
  await db.transaction('rw', db.taskKrs, async () => {
    await db.taskKrs.where('taskId').equals(taskId).delete();
    if (links.length > 0) {
      await db.taskKrs.bulkAdd(
        links.map((l) => ({
          taskId,
          keyResultId: l.keyResultId,
          expectedSaving: l.expectedSaving,
        })),
      );
    }
  });
}
