import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/client';
import type { TaskKr } from '@/db/schema';

export type TaskKrIndex = {
  /** taskId → links daquela task. */
  linksByTask: Record<number, TaskKr[]>;
  /** keyResultId → links que apontam para aquele KR. */
  linksByKr: Record<number, TaskKr[]>;
};

const EMPTY: TaskKrIndex = { linksByTask: {}, linksByKr: {} };

export function useTaskKrIndex(): TaskKrIndex {
  const data = useLiveQuery(async () => {
    const links = await db.taskKrs.toArray();
    const linksByTask: Record<number, TaskKr[]> = {};
    const linksByKr: Record<number, TaskKr[]> = {};
    for (const l of links) {
      if (!linksByTask[l.taskId]) linksByTask[l.taskId] = [];
      linksByTask[l.taskId]!.push(l);
      if (!linksByKr[l.keyResultId]) linksByKr[l.keyResultId] = [];
      linksByKr[l.keyResultId]!.push(l);
    }
    return { linksByTask, linksByKr };
  }, []);
  return data ?? EMPTY;
}
