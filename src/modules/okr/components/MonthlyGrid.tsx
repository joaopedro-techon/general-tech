import clsx from 'clsx';
import type { KeyResult } from '@/db/schema';
import { useActuals } from '../hooks/useActuals';
import { deleteActual, upsertActual } from '../repo';
import { cellStatus, monthlyTargetFor } from '../lib/status';
import { formatBRL } from '../lib/money';
import { MonthCellInput } from './MonthCellInput';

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
  const monthlyTarget = monthlyTargetFor(kr.targetValue);

  const ytdActual = Object.values(byMonth).reduce((sum, e) => sum + e.value, 0);
  const monthsWithData = Object.keys(byMonth).length;
  const ytdTarget = monthlyTarget * monthsWithData;
  const ytdVariance = ytdActual - ytdTarget;

  async function handleCommit(month: number, cents: number | null) {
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

  return (
    <div className="rounded-2xl bg-brand-white shadow-sm ring-1 ring-brand-navy/5">
      <header className="flex items-center justify-between border-b border-brand-navy/10 px-6 py-4">
        <div>
          <h3 className="text-base font-semibold text-brand-navy">
            Lançamentos mensais — {year}
          </h3>
          <p className="mt-0.5 text-xs text-brand-navy-soft">
            Meta mensal default: {formatBRL(monthlyTarget)} ({formatBRL(kr.targetValue)} / 12)
          </p>
        </div>
        <YtdBadge ytdActual={ytdActual} ytdTarget={ytdTarget} ytdVariance={ytdVariance} direction={kr.direction} />
      </header>

      <div className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-brand-cream/60 text-xs uppercase tracking-wider text-brand-navy-soft">
            <tr>
              <th className="px-6 py-2 text-left font-medium">Mês</th>
              <th className="px-4 py-2 text-right font-medium">Meta mensal</th>
              <th className="px-4 py-2 text-right font-medium">Realizado</th>
              <th className="px-4 py-2 text-right font-medium">Variação</th>
            </tr>
          </thead>
          <tbody>
            {MONTH_NAMES.map((label, idx) => {
              const month = idx + 1;
              const entry = byMonth[month];
              const status = cellStatus(entry?.value ?? null, monthlyTarget, kr.direction);
              const variance =
                entry == null
                  ? null
                  : kr.direction === 'decrease'
                    ? entry.value - monthlyTarget
                    : monthlyTarget - entry.value;

              return (
                <tr key={month} className="border-t border-brand-navy/5">
                  <td className="px-6 py-2 font-medium text-brand-navy">{label}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-brand-navy-soft">
                    {formatBRL(monthlyTarget)}
                  </td>
                  <td className="px-4 py-1.5">
                    <MonthCellInput
                      valueCents={entry?.value ?? null}
                      status={status}
                      onCommit={(cents) => handleCommit(month, cents)}
                    />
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
                        ? formatBRL(0)
                        : `${variance > 0 ? '+' : '−'}${formatBRL(Math.abs(variance))}`}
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

function YtdBadge({
  ytdActual,
  ytdTarget,
  ytdVariance,
  direction,
}: {
  ytdActual: number;
  ytdTarget: number;
  ytdVariance: number;
  direction: KeyResult['direction'];
}) {
  if (ytdTarget === 0) return null;
  const bad =
    (direction === 'decrease' && ytdVariance > 0) ||
    (direction === 'increase' && ytdVariance < 0);

  return (
    <div className="text-right">
      <p className="text-[10px] uppercase tracking-wider text-brand-navy-soft">YTD</p>
      <p className="text-sm font-semibold text-brand-navy">
        {formatBRL(ytdActual)}{' '}
        <span className="font-normal text-brand-navy-soft">/ {formatBRL(ytdTarget)}</span>
      </p>
      <p
        className={clsx(
          'text-xs tabular-nums',
          bad ? 'text-brand-danger' : 'text-brand-navy-soft',
        )}
      >
        {ytdVariance === 0
          ? formatBRL(0)
          : `${ytdVariance > 0 ? '+' : '−'}${formatBRL(Math.abs(ytdVariance))}`}
      </p>
    </div>
  );
}
