import clsx from 'clsx';
import { TASK_STATUS_LABEL, type TaskStatus } from '../lib/taskStatus';

const STYLES: Record<TaskStatus, string> = {
  not_started:
    'bg-brand-white text-brand-navy-soft ring-brand-navy/15',
  in_progress:
    'bg-brand-orange text-brand-navy ring-brand-orange',
  late:
    'bg-brand-danger text-brand-white ring-brand-danger',
  cancelled:
    'bg-brand-navy/5 text-brand-navy-soft ring-brand-navy/15 italic line-through',
  done:
    'bg-brand-navy text-brand-white ring-brand-navy',
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 whitespace-nowrap',
        STYLES[status],
      )}
    >
      {TASK_STATUS_LABEL[status]}
    </span>
  );
}
