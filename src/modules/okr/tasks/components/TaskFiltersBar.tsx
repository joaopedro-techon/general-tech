import clsx from 'clsx';
import { TASK_STATUS_LABEL, type TaskStatus } from '../lib/taskStatus';

export type TaskFilters = {
  /** Vazio = todos os status. */
  statuses: TaskStatus[];
  /** null = todos os responsáveis. */
  owner: string | null;
  /** null = todos os KRs. */
  krId: number | null;
};

export const EMPTY_FILTERS: TaskFilters = {
  statuses: [],
  owner: null,
  krId: null,
};

export function hasActiveFilters(f: TaskFilters): boolean {
  return f.statuses.length > 0 || f.owner != null || f.krId != null;
}

type TaskFiltersBarProps = {
  filters: TaskFilters;
  onChange: (next: TaskFilters) => void;
  availableOwners: string[];
  availableKrs: { id: number; label: string }[];
};

const STATUS_ORDER: TaskStatus[] = [
  'not_started',
  'in_progress',
  'late',
  'done',
  'cancelled',
];

export function TaskFiltersBar({
  filters,
  onChange,
  availableOwners,
  availableKrs,
}: TaskFiltersBarProps) {
  function toggleStatus(s: TaskStatus) {
    const has = filters.statuses.includes(s);
    const next = has
      ? filters.statuses.filter((x) => x !== s)
      : [...filters.statuses, s];
    onChange({ ...filters, statuses: next });
  }

  return (
    <div className="space-y-3 rounded-2xl bg-brand-white p-4 ring-1 ring-brand-navy/10">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-navy-soft">
          Status
        </span>
        {STATUS_ORDER.map((s) => {
          const active = filters.statuses.includes(s);
          return (
            <button
              key={s}
              type="button"
              onClick={() => toggleStatus(s)}
              className={clsx(
                'rounded-md px-2.5 py-1 text-xs font-medium ring-1 transition',
                active
                  ? 'bg-brand-navy text-brand-white ring-brand-navy'
                  : 'bg-brand-white text-brand-navy-soft ring-brand-navy/15 hover:bg-brand-cream',
              )}
            >
              {TASK_STATUS_LABEL[s]}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-navy-soft">
            Responsável
          </span>
          <select
            value={filters.owner ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                owner: e.target.value === '' ? null : e.target.value,
              })
            }
            className="rounded-md border border-brand-navy/15 bg-brand-white px-2 py-1 text-sm focus:border-brand-orange focus:outline-none"
          >
            <option value="">Todos</option>
            {availableOwners.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-navy-soft">
            KR vinculado
          </span>
          <select
            value={filters.krId ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                krId: e.target.value === '' ? null : Number(e.target.value),
              })
            }
            className="rounded-md border border-brand-navy/15 bg-brand-white px-2 py-1 text-sm focus:border-brand-orange focus:outline-none"
          >
            <option value="">Todos</option>
            {availableKrs.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>

        {hasActiveFilters(filters) && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="ml-auto text-xs font-medium text-brand-navy-soft underline-offset-2 hover:text-brand-navy hover:underline"
          >
            Limpar filtros
          </button>
        )}
      </div>
    </div>
  );
}
