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

const backupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  objectives: z.array(objectiveSchema),
  keyResults: z.array(keyResultSchema),
  actualEntries: z.array(actualEntrySchema),
});

export type BackupFile = z.infer<typeof backupSchema>;

export type BackupSummary = {
  objectives: number;
  keyResults: number;
  actualEntries: number;
};

export async function buildBackup(): Promise<BackupFile> {
  const [objectives, keyResults, actualEntries] = await Promise.all([
    db.objectives.toArray(),
    db.keyResults.toArray(),
    db.actualEntries.toArray(),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    objectives,
    keyResults,
    actualEntries,
  };
}

export function backupSummary(backup: BackupFile): BackupSummary {
  return {
    objectives: backup.objectives.length,
    keyResults: backup.keyResults.length,
    actualEntries: backup.actualEntries.length,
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

export function parseBackup(text: string): BackupFile {
  const json = JSON.parse(text) as unknown;
  return backupSchema.parse(json);
}

/**
 * Substitui o conteúdo atual do banco pelo backup informado (atômico).
 */
export async function restoreBackup(backup: BackupFile): Promise<BackupSummary> {
  await db.transaction(
    'rw',
    db.objectives,
    db.keyResults,
    db.actualEntries,
    async () => {
      await db.objectives.clear();
      await db.keyResults.clear();
      await db.actualEntries.clear();
      if (backup.objectives.length > 0) await db.objectives.bulkAdd(backup.objectives);
      if (backup.keyResults.length > 0) await db.keyResults.bulkAdd(backup.keyResults);
      if (backup.actualEntries.length > 0)
        await db.actualEntries.bulkAdd(backup.actualEntries);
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
