import { useMemo, useState } from 'react';
import { Button } from '@/ui/Button';
import type { Task } from '@/db/schema';
import { formatBRL } from '../../lib/money';
import { useTaskRows } from '../hooks/useTaskRows';
import { TaskStatusBadge } from './TaskStatusBadge';
import { TaskFormModal } from './TaskFormModal';

type LinkedTasksSectionProps = {
  keyResultId: number;
  onNavigateToTasks: (krId: number) => void;
};

const PREVIEW_LIMIT = 5;

export function LinkedTasksSection({
  keyResultId,
  onNavigateToTasks,
}: LinkedTasksSectionProps) {
  const rows = useTaskRows();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  const linked = useMemo(
    () => rows.filter((r) => r.links.some((l) => l.kr.id === keyResultId)),
    [rows, keyResultId],
  );

  const preview = linked.slice(0, PREVIEW_LIMIT);
  const hasOverflow = linked.length > PREVIEW_LIMIT;

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(task: Task) {
    setEditing(task);
    setModalOpen(true);
  }

  return (
    <section className="rounded-2xl bg-brand-white p-6 shadow-sm ring-1 ring-brand-navy/5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-brand-navy">
            Tarefas vinculadas
          </h3>
          <p className="text-xs text-brand-navy-soft">
            {linked.length === 0
              ? 'Quebre este KR em ações concretas com prazo e responsável.'
              : `${linked.length} tarefa${linked.length === 1 ? '' : 's'} vinculada${linked.length === 1 ? '' : 's'}.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {linked.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigateToTasks(keyResultId)}
              className="text-xs font-medium text-brand-navy-soft underline-offset-2 hover:text-brand-navy hover:underline"
            >
              Ver todas →
            </button>
          )}
          <Button size="sm" variant="secondary" onClick={openNew}>
            + Nova tarefa
          </Button>
        </div>
      </div>

      {linked.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-brand-navy/15 bg-brand-cream/40 p-6 text-center text-sm text-brand-navy-soft">
          Nenhuma tarefa vinculada ainda.
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-brand-navy/5 rounded-lg ring-1 ring-brand-navy/5">
          {preview.map((r) => {
            const link = r.links.find((l) => l.kr.id === keyResultId);
            const saving = link?.expectedSaving ?? 0;
            return (
              <li
                key={r.task.id}
                onClick={() => openEdit(r.task)}
                className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-brand-cream/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-brand-navy">
                    {r.task.name}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-brand-navy-soft">
                    {r.task.owner}
                    {r.task.dueDate && ` · prazo ${formatDateBR(r.task.dueDate)}`}
                  </div>
                </div>
                <span className="shrink-0 text-sm tabular-nums text-brand-navy">
                  {saving > 0 ? formatBRL(saving) : '—'}
                </span>
                <TaskStatusBadge status={r.status} />
              </li>
            );
          })}
          {hasOverflow && (
            <li className="px-4 py-2 text-center text-xs text-brand-navy-soft">
              + {linked.length - PREVIEW_LIMIT} tarefa
              {linked.length - PREVIEW_LIMIT === 1 ? '' : 's'} —{' '}
              <button
                type="button"
                onClick={() => onNavigateToTasks(keyResultId)}
                className="font-medium underline-offset-2 hover:underline"
              >
                ver todas
              </button>
            </li>
          )}
        </ul>
      )}

      <TaskFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        defaultKrIds={editing ? undefined : [keyResultId]}
      />
    </section>
  );
}

function formatDateBR(iso?: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}
