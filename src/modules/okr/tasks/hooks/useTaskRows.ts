import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/client';
import type { KeyResult, Objective, Task, TaskKr } from '@/db/schema';
import {
  isLateCompletion,
  taskStatus,
  todayIso,
  type TaskStatus,
} from '../lib/taskStatus';

export type TaskRowLink = {
  kr: KeyResult;
  objective: Objective;
  /** Em centavos, na unidade do KR daquele link. */
  expectedSaving?: number;
};

export type TaskRow = {
  task: Task;
  status: TaskStatus;
  lateCompletion: boolean;
  links: TaskRowLink[];
  /** Soma de `expectedSaving` dos links. Em centavos. Hoje todos os KRs são BRL. */
  totalExpectedSaving: number;
};

export function useTaskRows(): TaskRow[] {
  const today = todayIso();
  const data = useLiveQuery(async () => {
    const [tasks, links, krs, objectives] = await Promise.all([
      db.tasks.orderBy('createdAt').reverse().toArray(),
      db.taskKrs.toArray(),
      db.keyResults.toArray(),
      db.objectives.toArray(),
    ]);

    const krById: Record<number, KeyResult> = {};
    for (const k of krs) if (k.id != null) krById[k.id] = k;

    const objById: Record<number, Objective> = {};
    for (const o of objectives) if (o.id != null) objById[o.id] = o;

    const linksByTask: Record<number, TaskKr[]> = {};
    for (const l of links) {
      if (!linksByTask[l.taskId]) linksByTask[l.taskId] = [];
      linksByTask[l.taskId]!.push(l);
    }

    return tasks
      .filter((t): t is Task & { id: number } => t.id != null)
      .map((t): TaskRow => {
        const taskLinks = linksByTask[t.id] ?? [];
        const enrichedLinks: TaskRowLink[] = taskLinks
          .map((l): TaskRowLink | null => {
            const kr = krById[l.keyResultId];
            if (!kr) return null;
            const obj = objById[kr.objectiveId];
            if (!obj) return null;
            return { kr, objective: obj, expectedSaving: l.expectedSaving };
          })
          .filter((v): v is TaskRowLink => v != null);

        const totalExpectedSaving = enrichedLinks.reduce(
          (sum, l) => sum + (l.expectedSaving ?? 0),
          0,
        );

        return {
          task: t,
          status: taskStatus(t, today),
          lateCompletion: isLateCompletion(t),
          links: enrichedLinks,
          totalExpectedSaving,
        };
      });
  }, []);
  return data ?? [];
}
