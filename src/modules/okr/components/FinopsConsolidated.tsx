import clsx from 'clsx';
import type { ActualEntry, KeyResult } from '@/db/schema';
import { computeConsolidatedFinops } from '../lib/consolidated';
import type { ForecastStatus } from '../lib/forecast';
import { formatBRL } from '../lib/money';

type FinopsConsolidatedProps = {
  krs: KeyResult[];
  actualsByKr: Record<number, ActualEntry[]>;
  year: number;
};

const STATUS_META: Record<
  ForecastStatus,
  { label: string; bg: string; ring: string; dot: string }
> = {
  on_target: {
    label: 'No alvo',
    bg: 'bg-brand-navy/5',
    ring: 'ring-brand-navy/20',
    dot: 'bg-brand-navy',
  },
  attention: {
    label: 'Atenção',
    bg: 'bg-brand-orange/10',
    ring: 'ring-brand-orange/40',
    dot: 'bg-brand-orange',
  },
  risk: {
    label: 'Em risco',
    bg: 'bg-brand-danger/10',
    ring: 'ring-brand-danger/40',
    dot: 'bg-brand-danger',
  },
  unknown: {
    label: 'Sem dados',
    bg: 'bg-brand-cream',
    ring: 'ring-brand-navy/10',
    dot: 'bg-brand-navy-soft/40',
  },
};

export function FinopsConsolidated({ krs, actualsByKr, year }: FinopsConsolidatedProps) {
  const c = computeConsolidatedFinops(krs, actualsByKr);

  if (c.totalKrs === 0) return null;

  const status = STATUS_META[c.status];
  const gapSign =
    c.gapToTarget == null ? '' : c.gapToTarget > 0 ? '+' : c.gapToTarget < 0 ? '−' : '';
  const gapAbs = c.gapToTarget == null ? null : Math.abs(c.gapToTarget);

  return (
    <section
      className={clsx(
        'rounded-2xl bg-brand-white p-6 shadow-sm ring-1 transition',
        status.ring,
      )}
    >
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-brand-navy-soft">
            FinOps consolidado · {year}
          </p>
          <h3 className="mt-1 text-xl font-semibold text-brand-navy">
            AWS + Mainframe
          </h3>
          <p className="mt-0.5 text-xs text-brand-navy-soft">
            {c.krsWithData} de {c.totalKrs} KR{c.totalKrs === 1 ? '' : 's'} com lançamentos
          </p>
        </div>
        <div
          className={clsx(
            'flex items-center gap-2 rounded-lg px-3 py-1.5 ring-1',
            status.bg,
            status.ring,
          )}
        >
          <span className={clsx('inline-block size-2.5 rounded-full', status.dot)} />
          <span className="text-sm font-semibold text-brand-navy">{status.label}</span>
        </div>
      </header>

      <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Baseline" value={formatBRL(c.baseline)} />
        <Stat label="Meta" value={formatBRL(c.target)} accent />
        <Stat label="FYF" value={formatBRL(c.fyf)} />
        <Stat
          label="YTD"
          value={c.krsWithData === 0 ? '—' : formatBRL(c.ytdActual)}
          hint={
            c.krsWithData === 0
              ? 'sem lançamentos'
              : `${c.krsWithData} KR${c.krsWithData === 1 ? '' : 's'}`
          }
        />
        <Stat
          label="Run-rate"
          value={c.runRate == null ? '—' : formatBRL(c.runRate)}
          hint={
            gapAbs == null
              ? 'YTD anualizado'
              : `gap ${gapSign}${formatBRL(gapAbs)} vs. meta`
          }
          danger={c.status === 'risk'}
        />
      </dl>
    </section>
  );
}

function Stat({
  label,
  value,
  hint,
  accent,
  danger,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="rounded-xl border border-brand-navy/10 bg-brand-cream/40 p-3">
      <p className="text-[10px] uppercase tracking-wider text-brand-navy-soft">{label}</p>
      <p
        className={clsx(
          'mt-1 text-lg font-semibold tabular-nums',
          danger ? 'text-brand-danger' : accent ? 'text-brand-orange' : 'text-brand-navy',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[10px] text-brand-navy-soft">{hint}</p>}
    </div>
  );
}
