import { useState } from 'react';
import clsx from 'clsx';
import type { ActualEntry, KeyResult } from '@/db/schema';
import type { CellStatus } from '../lib/status';
import { useActuals } from '../hooks/useActuals';
import { deleteActual, setMonthlyTarget, upsertActual } from '../repo';
import {
  cellStatus,
  defaultMonthlyTarget,
  monthlyTargetFor,
  ytdTargetFor,
} from '../lib/status';
import { formatUnit } from '../lib/units';
import { MonthCellInput } from './MonthCellInput';
import { MonthlyTargetCell } from './MonthlyTargetCell';
import { ActualDetailsModal } from './ActualDetailsModal';

const MONTH_NAMES = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

type MonthlyGridProps = {
  kr: KeyResult;
  year: number;
};

export function MonthlyGrid({ kr, year }: MonthlyGridProps) {
  const { byMonth } = useActuals(kr.id ?? null, year);
  const defaultTarget = defaultMonthlyTarget(kr.targetValue);
  const monthlyBudget =
    kr.budgetValue == null ? null : Math.round(kr.budgetValue / 12);
  const [detailsMonth, setDetailsMonth] = useState<number | null>(null);

  const monthsWithData = Object.keys(byMonth).length;
  const ytdActual = Object.values(byMonth).reduce((sum, e) => sum + e.value, 0);
  const ytdTarget = (() => {
    let total = 0;
    for (const m of Object.keys(byMonth)) {
      total += monthlyTargetFor(kr, Number(m));
    }
    return total;
  })();
  const ytdVariance = ytdActual - ytdTarget;

  async function handleCommitActual(month: number, cents: number | null) {
    if (kr.id == null) return;
    if (cents == null) {
      const existing = byMonth[month];
      if (existing?.id != null) await deleteActual(existing.id);
      return;
    }
    await upsertActual({
      keyResultId: kr.id,
      periodYear: year,
      periodMonth: month,
      value: cents,
    });
  }

  async function handleCommitTarget(month: number, cents: number | null) {
    if (kr.id == null) return;
    await setMonthlyTarget(kr.id, month, cents);
  }

  const annualTargetFromMonthly = ytdTargetFor(kr, 12);
  const hasOverrides =
    kr.monthlyTargets != null && Object.keys(kr.monthlyTargets).length > 0;

  return (
    <div className="rounded-2xl bg-brand-white shadow-sm ring-1 ring-brand-navy/5">
      <header className="flex items-center justify-between border-b border-brand-navy/10 px-6 py-4">
        <div>
          <h3 className="text-base font-semibold text-brand-navy">
            Lançamentos mensais — {year}
          </h3>
          <p className="mt-0.5 text-xs text-brand-navy-soft">
            Meta mensal default: {formatUnit(defaultTarget, kr.unit)} (
            {formatUnit(kr.targetValue, kr.unit)} / 12)
            {hasOverrides && (
              <>
                {' '}
                ·{' '}
                <span className="text-brand-orange">
                  com customizações ({Object.keys(kr.monthlyTargets ?? {}).length})
                </span>
                {' — soma anual: '}
                {formatUnit(annualTargetFromMonthly, kr.unit)}
              </>
            )}
          </p>
        </div>
        <YtdBadge
          ytdActual={ytdActual}
          ytdTarget={ytdTarget}
          ytdVariance={ytdVariance}
          monthsWithData={monthsWithData}
          direction={kr.direction}
          unit={kr.unit}
        />
      </header>

      <div className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-brand-cream/60 text-xs uppercase tracking-wider text-brand-navy-soft">
            <tr>
              <th className="px-6 py-2 text-left font-medium">Mês</th>
              <th className="px-4 py-2 text-right font-medium">Meta mensal</th>
              {monthlyBudget != null && (
                <th className="px-4 py-2 text-right font-medium">Orçado mensal</th>
              )}
              <th className="px-4 py-2 text-right font-medium">Realizado</th>
              <th className="px-4 py-2 text-right font-medium">Variação</th>
            </tr>
          </thead>
          <tbody>
            {MONTH_NAMES.map((label, idx) => {
              const month = idx + 1;
              const entry = byMonth[month];
              const target = monthlyTargetFor(kr, month);
              const override = kr.monthlyTargets?.[String(month)];
              const status = cellStatus(entry?.value ?? null, target, kr.direction);
              const variance =
                entry == null
                  ? null
                  : kr.direction === 'decrease'
                    ? entry.value - target
                    : target - entry.value;

              return (
                <tr key={month} className="border-t border-brand-navy/5">
                  <td className="px-6 py-2 font-medium text-brand-navy">{label}</td>
                  <td className="px-4 py-1.5">
                    <MonthlyTargetCell
                      defaultCents={defaultTarget}
                      overrideCents={override}
                      unit={kr.unit}
                      onCommit={(cents) => handleCommitTarget(month, cents)}
                    />
                  </td>
                  {monthlyBudget != null && (
                    <td className="px-4 py-2 text-right tabular-nums text-brand-navy-soft">
                      {formatUnit(monthlyBudget, kr.unit)}
                    </td>
                  )}
                  <td className="px-4 py-1.5">
                    <div className="flex items-center gap-1">
                      <div className="flex-1">
                        {entry?.items && entry.items.length > 0 ? (
                          <ItemizedActualDisplay
                            value={entry.value}
                            unit={kr.unit}
                            status={status}
                            itemsCount={entry.items.length}
                            onClick={() => setDetailsMonth(month)}
                          />
                        ) : (
                          <MonthCellInput
                            valueCents={entry?.value ?? null}
                            status={status}
                            unit={kr.unit}
                            onCommit={(cents) => handleCommitActual(month, cents)}
                          />
                        )}
                      </div>
                      <DetailsButton
                        entry={entry ?? null}
                        onClick={() => setDetailsMonth(month)}
                      />
                    </div>
                  </td>
                  <td
                    className={clsx(
                      'px-4 py-2 text-right tabular-nums',
                      variance == null && 'text-brand-navy-soft/40',
                      variance != null &&
                        (status === 'on_target'
                          ? 'text-brand-navy'
                          : status === 'attention'
                            ? 'text-brand-orange'
                            : 'text-brand-danger'),
                    )}
                  >
                    {variance == null
                      ? '—'
                      : variance === 0
                        ? formatUnit(0, kr.unit)
                        : `${variance > 0 ? '+' : '−'}${formatUnit(Math.abs(variance), kr.unit)}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ActualDetailsModal
        open={detailsMonth != null}
        onClose={() => setDetailsMonth(null)}
        kr={kr}
        year={year}
        month={detailsMonth ?? 1}
        entry={detailsMonth != null ? (byMonth[detailsMonth] ?? null) : null}
      />
    </div>
  );
}

const STATUS_RING_READONLY: Record<CellStatus, string> = {
  on_target: 'ring-1 ring-brand-navy/30 bg-brand-navy/5',
  attention: 'ring-1 ring-brand-orange/60 bg-brand-orange/15',
  risk: 'ring-1 ring-brand-danger/60 bg-brand-danger/10',
  neutral: 'ring-1 ring-brand-navy/10 bg-brand-white',
};

function ItemizedActualDisplay({
  value,
  unit,
  status,
  itemsCount,
  onClick,
}: {
  value: number;
  unit: string;
  status: CellStatus;
  itemsCount: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${itemsCount} ${itemsCount === 1 ? 'item' : 'itens'} — clique para editar`}
      className={clsx(
        'group flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-right text-sm tabular-nums transition hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-brand-orange/40',
        STATUS_RING_READONLY[status],
      )}
    >
      <span className="rounded bg-brand-navy/10 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-brand-navy-soft">
        {itemsCount} {itemsCount === 1 ? 'item' : 'itens'}
      </span>
      <span className="font-medium text-brand-navy">{formatUnit(value, unit)}</span>
    </button>
  );
}

function DetailsButton({
  entry,
  onClick,
}: {
  entry: ActualEntry | null;
  onClick: () => void;
}) {
  const hasItems = (entry?.items?.length ?? 0) > 0;
  const hasNote = !hasItems && !!entry?.note;
  const highlighted = hasItems || hasNote;

  const title = hasItems
    ? `${entry?.items?.length} ${entry?.items?.length === 1 ? 'item' : 'itens'} — abrir detalhes`
    : hasNote
      ? `Nota: ${entry?.note}`
      : 'Detalhar este lançamento em itens';

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label="Detalhes do lançamento"
      className={clsx(
        'relative inline-flex size-7 shrink-0 items-center justify-center rounded-md transition',
        highlighted
          ? 'bg-brand-orange/10 text-brand-orange hover:bg-brand-orange/20'
          : 'text-brand-navy-soft hover:bg-brand-navy/5',
      )}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M4 6h16M4 12h16M4 18h10"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      {highlighted && (
        <span
          aria-hidden
          className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-brand-orange"
        />
      )}
    </button>
  );
}

function YtdBadge({
  ytdActual,
  ytdTarget,
  ytdVariance,
  monthsWithData,
  direction,
  unit,
}: {
  ytdActual: number;
  ytdTarget: number;
  ytdVariance: number;
  monthsWithData: number;
  direction: KeyResult['direction'];
  unit: string;
}) {
  if (monthsWithData === 0 || ytdTarget === 0) return null;
  const bad =
    (direction === 'decrease' && ytdVariance > 0) ||
    (direction === 'increase' && ytdVariance < 0);

  return (
    <div className="text-right">
      <p className="text-[10px] uppercase tracking-wider text-brand-navy-soft">YTD</p>
      <p className="text-sm font-semibold text-brand-navy">
        {formatUnit(ytdActual, unit)}{' '}
        <span className="font-normal text-brand-navy-soft">/ {formatUnit(ytdTarget, unit)}</span>
      </p>
      <p
        className={clsx(
          'text-xs tabular-nums',
          bad ? 'text-brand-danger' : 'text-brand-navy-soft',
        )}
      >
        {ytdVariance === 0
          ? formatUnit(0, unit)
          : `${ytdVariance > 0 ? '+' : '−'}${formatUnit(Math.abs(ytdVariance), unit)}`}
      </p>
    </div>
  );
}
