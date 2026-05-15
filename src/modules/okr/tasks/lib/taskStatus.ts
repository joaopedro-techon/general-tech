import type { Task } from '@/db/schema';

export type TaskStatus =
  | 'not_started'
  | 'in_progress'
  | 'late'
  | 'cancelled'
  | 'done';

export type TaskStatusInput = Pick<
  Task,
  'startDate' | 'dueDate' | 'completedAt' | 'cancelledAt'
>;

/**
 * Status derivado das datas. `today` é ISO 'YYYY-MM-DD'; comparações usam
 * ordem lexicográfica (válida para esse formato).
 *
 * Precedência: cancelado → concluído → atrasado → em andamento → não iniciado.
 * Cancelado vence concluído defensivamente (a UI não deve permitir ambos).
 */
export function taskStatus(task: TaskStatusInput, today: string): TaskStatus {
  if (task.cancelledAt) return 'cancelled';
  if (task.completedAt) return 'done';
  if (task.dueDate && task.dueDate < today) return 'late';
  if (task.startDate && task.startDate <= today) return 'in_progress';
  return 'not_started';
}

/** Tarefa foi concluída, mas depois do prazo. Útil como badge informativa. */
export function isLateCompletion(task: TaskStatusInput): boolean {
  return !!(
    task.completedAt &&
    task.dueDate &&
    !task.cancelledAt &&
    task.completedAt > task.dueDate
  );
}

/** Hoje em ISO 'YYYY-MM-DD' no fuso local (consistente com inputs `type="date"`). */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  not_started: 'Não iniciado',
  in_progress: 'Em andamento',
  late: 'Atrasado',
  cancelled: 'Cancelado',
  done: 'Concluído',
};
