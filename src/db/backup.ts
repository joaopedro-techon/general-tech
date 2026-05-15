import { z } from 'zod';
import { db } from './client';

export const LAST_EXPORT_KEY = 'gerencia.lastExportAt';

const objectiveSchema = z.object({
  id: z.number().optional(),
  title: z.string(),
  year: z.number().int(),
  owner: z.string(),
  createdAt: z.string(),
});

const keyResultSchema = z.object({
  id: z.number().optional(),
  objectiveId: z.number(),
  title: z.string(),
  krType: z.enum(['finops_aws', 'finops_mainframe', 'custom']),
  unit: z.string(),
  direction: z.enum(['decrease', 'increase']),
  baselineValue: z.number().int(),
  baselineYear: z.number().int(),
  targetValue: z.number().int(),
  fyfValue: z.number().int(),
  budgetValue: z.number().int().optional(),
  monthlyTargets: z.record(z.string(), z.number().int()).optional(),
});

const actualItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  value: z.number().int(),
  note: z.string().optional(),
});

const actualEntrySchema = z.object({
  id: z.number().optional(),
  keyResultId: z.number(),
  periodYear: z.number().int(),
  periodMonth: z.number().int().min(1).max(12),
  value: z.number().int(),
  note: z.string().optional(),
  items: z.array(actualItemSchema).optional(),
  createdAt: z.string(),
});

const taskSchema = z.object({
  id: z.number().optional(),
  name: z.string(),
  description: z.string().optional(),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
  completedAt: z.string().optional(),
  cancelledAt: z.string().optional(),
  cancelReason: z.string().optional(),
  owner: z.string(),
  createdAt: z.string(),
});

const taskKrSchema = z.object({
  id: z.number().optional(),
  taskId: z.number(),
  keyResultId: z.number(),
  expectedSaving: z.number().int().optional(),
});

const backupV1Schema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  objectives: z.array(objectiveSchema),
  keyResults: z.array(keyResultSchema),
  actualEntries: z.array(actualEntrySchema),
});

const backupV2Schema = z.object({
  version: z.literal(2),
  exportedAt: z.string(),
  objectives: z.array(objectiveSchema),
  keyResults: z.array(keyResultSchema),
  actualEntries: z.array(actualEntrySchema),
  tasks: z.array(taskSchema),
  taskKrs: z.array(taskKrSchema),
});

const rawBackupSchema = z.discriminatedUnion('version', [
  backupV1Schema,
  backupV2Schema,
]);

export type BackupFile = z.infer<typeof backupV2Schema>;

export type BackupSummary = {
  objectives: number;
  keyResults: number;
  actualEntries: number;
  tasks: number;
  taskKrLinks: number;
};

export async function buildBackup(): Promise<BackupFile> {
  const [objectives, keyResults, actualEntries, tasks, taskKrs] = await Promise.all([
    db.objectives.toArray(),
    db.keyResults.toArray(),
    db.actualEntries.toArray(),
    db.tasks.toArray(),
    db.taskKrs.toArray(),
  ]);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    objectives,
    keyResults,
    actualEntries,
    tasks,
    taskKrs,
  };
}

export function backupSummary(backup: BackupFile): BackupSummary {
  return {
    objectives: backup.objectives.length,
    keyResults: backup.keyResults.length,
    actualEntries: backup.actualEntries.length,
    tasks: backup.tasks.length,
    taskKrLinks: backup.taskKrs.length,
  };
}

export function downloadBackup(backup: BackupFile): void {
  const yyyy = backup.exportedAt.slice(0, 10);
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gerencia-backup-${yyyy}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Aceita arquivos v1 (sem tasks/taskKrs) e v2. Normaliza para v2: v1 vira v2
 * com `tasks: []` e `taskKrs: []`, e o restore se vira igual a partir daí.
 */
export function parseBackup(text: string): BackupFile {
  const json = JSON.parse(text) as unknown;
  const parsed = rawBackupSchema.parse(json);
  if (parsed.version === 1) {
    return {
      version: 2,
      exportedAt: parsed.exportedAt,
      objectives: parsed.objectives,
      keyResults: parsed.keyResults,
      actualEntries: parsed.actualEntries,
      tasks: [],
      taskKrs: [],
    };
  }
  return parsed;
}

/**
 * Substitui o conteúdo atual do banco pelo backup informado (atômico).
 */
export async function restoreBackup(backup: BackupFile): Promise<BackupSummary> {
  await db.transaction(
    'rw',
    [db.objectives, db.keyResults, db.actualEntries, db.tasks, db.taskKrs],
    async () => {
      await db.objectives.clear();
      await db.keyResults.clear();
      await db.actualEntries.clear();
      await db.tasks.clear();
      await db.taskKrs.clear();
      if (backup.objectives.length > 0) await db.objectives.bulkAdd(backup.objectives);
      if (backup.keyResults.length > 0) await db.keyResults.bulkAdd(backup.keyResults);
      if (backup.actualEntries.length > 0)
        await db.actualEntries.bulkAdd(backup.actualEntries);
      if (backup.tasks.length > 0) await db.tasks.bulkAdd(backup.tasks);
      if (backup.taskKrs.length > 0) await db.taskKrs.bulkAdd(backup.taskKrs);
    },
  );
  return backupSummary(backup);
}

export function readLastExportAt(): string | null {
  try {
    return localStorage.getItem(LAST_EXPORT_KEY);
  } catch {
    return null;
  }
}

export function writeLastExportAt(iso: string): void {
  try {
    localStorage.setItem(LAST_EXPORT_KEY, iso);
  } catch {
    // localStorage indisponível (modo privado em alguns browsers) — apenas ignora.
  }
}
