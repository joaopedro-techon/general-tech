import clsx from 'clsx';
import { formatBRL } from '../../lib/money';
import type { TaskRow } from '../hooks/useTaskRows';
import { TaskStatusBadge } from './TaskStatusBadge';

type TasksTableProps = {
  rows: TaskRow[];
  onRowClick?: (taskId: number) => void;
};

function formatDateBR(iso?: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function TasksTable({ rows, onRowClick }: TasksTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl bg-brand-white ring-1 ring-brand-navy/10">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="border-b border-brand-navy/10 bg-brand-cream/50 text-left text-[11px] uppercase tracking-wider text-brand-navy-soft">
            <tr>
              <th className="px-4 py-3 font-semibold">Tarefa</th>
              <th className="px-4 py-3 font-semibold">Responsável</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">Início</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">Previsto</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">Conclusão</th>
              <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                Saving esperado
              </th>
              <th className="px-4 py-3 font-semibold">KRs</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => {
              const t = row.task;
              const clickable = onRowClick != null && t.id != null;
              return (
                <tr
                  key={t.id}
                  onClick={() => clickable && onRowClick!(t.id!)}
                  className={clsx(
                    idx > 0 && 'border-t border-brand-navy/5',
                    clickable && 'cursor-pointer hover:bg-brand-cream/50',
                  )}
                >
                  <td className="px-4 py-3 align-top">
                    <div className="font-medium text-brand-navy">{t.name}</div>
                    {t.description && (
                      <div className="mt-0.5 line-clamp-2 max-w-md text-xs text-brand-navy-soft">
                        {t.description}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top text-brand-navy">
                    {t.owner || '—'}
                  </td>
                  <td className="px-4 py-3 align-top tabular-nums text-brand-navy-soft whitespace-nowrap">
                    {formatDateBR(t.startDate)}
                  </td>
                  <td className="px-4 py-3 align-top tabular-nums text-brand-navy-soft whitespace-nowrap">
                    {formatDateBR(t.dueDate)}
                  </td>
                  <td className="px-4 py-3 align-top tabular-nums text-brand-navy-soft whitespace-nowrap">
                    {formatDateBR(t.completedAt)}
                    {row.lateCompletion && (
                      <span
                        className="ml-1 inline-flex items-center rounded bg-brand-danger/10 px-1 text-[10px] font-medium text-brand-danger"
                        title="Concluída depois do prazo"
                      >
                        tardia
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right align-top tabular-nums text-brand-navy whitespace-nowrap">
                    {row.totalExpectedSaving > 0
                      ? formatBRL(row.totalExpectedSaving)
                      : '—'}
                  </td>
                  <td className="px-4 py-3 align-top">
                    {row.links.length === 0 ? (
                      <span className="text-xs text-brand-navy-soft">
                        Sem vínculo
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {row.links.map((l) => (
                          <span
                            key={l.kr.id}
                            title={`${l.objective.title} · ${l.kr.title}`}
                            className="inline-flex max-w-[14rem] items-center truncate rounded-md bg-brand-orange-soft px-2 py-0.5 text-xs text-brand-navy"
                          >
                            {l.kr.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <TaskStatusBadge status={row.status} />
                    {t.cancelReason && row.status === 'cancelled' && (
                      <div
                        className="mt-1 max-w-[14rem] text-[11px] text-brand-navy-soft"
                        title={t.cancelReason}
                      >
                        {t.cancelReason}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
