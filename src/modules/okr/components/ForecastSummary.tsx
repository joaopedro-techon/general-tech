import clsx from 'clsx';
import type { KeyResult } from '@/db/schema';
import { formatUnit } from '../lib/units';
import { computeForecast, type ForecastStatus } from '../lib/forecast';
import { useActuals } from '../hooks/useActuals';

type ForecastSummaryProps = {
  kr: KeyResult;
  year: number;
};

const STATUS_META: Record<
  ForecastStatus,
  { label: string; ring: string; bg: string; dot: string; text: string }
> = {
  on_target: {
    label: 'No alvo',
    ring: 'ring-brand-navy/30',
    bg: 'bg-brand-navy/5',
    dot: 'bg-brand-navy',
    text: 'text-brand-navy',
  },
  attention: {
    label: 'Atenção',
    ring: 'ring-brand-orange/60',
    bg: 'bg-brand-orange/15',
    dot: 'bg-brand-orange',
    text: 'text-brand-navy',
  },
  risk: {
    label: 'Em risco',
    ring: 'ring-brand-danger/60',
    bg: 'bg-brand-danger/10',
    dot: 'bg-brand-danger',
    text: 'text-brand-danger',
  },
  unknown: {
    label: 'Sem dados',
    ring: 'ring-brand-navy/10',
    bg: 'bg-brand-cream/40',
    dot: 'bg-brand-navy-soft/40',
    text: 'text-brand-navy-soft',
  },
};

export function ForecastSummary({ kr, year }: ForecastSummaryProps) {
  const { entries } = useActuals(kr.id ?? null, year);
  const forecast = computeForecast({
    actuals: entries,
    targetCents: kr.targetValue,
    direction: kr.direction,
  });

  const status = STATUS_META[forecast.status];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label={`Baseline ${kr.baselineYear}`} value={formatUnit(kr.baselineValue, kr.unit)} />
        <Stat label="Meta" value={formatUnit(kr.targetValue, kr.unit)} accent />
        <Stat
          label="Orçado"
          value={kr.budgetValue == null ? '—' : formatUnit(kr.budgetValue, kr.unit)}
          hint={kr.budgetValue == null ? 'não cadastrado' : undefined}
        />
        <Stat label="FYF" value={formatUnit(kr.fyfValue, kr.unit)} />
        <StatusCard
          label={status.label}
          monthsWithData={forecast.monthsWithData}
          ring={status.ring}
          bg={status.bg}
          dot={status.dot}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="YTD realizado"
          value={formatUnit(forecast.ytdActual, kr.unit)}
          hint={
            forecast.monthsWithData === 0
              ? 'sem lançamentos'
              : `${forecast.monthsWithData} ${forecast.monthsWithData === 1 ? 'mês' : 'meses'}`
          }
        />
        <Stat
          label="Run-rate projetado"
          value={forecast.runRate == null ? '—' : formatUnit(forecast.runRate, kr.unit)}
          hint="YTD anualizado"
        />
        <Stat
          label="Gap vs. meta"
          value={
            forecast.gapToTarget == null
              ? '—'
              : `${forecast.gapToTarget > 0 ? '+' : forecast.gapToTarget < 0 ? '−' : ''}${formatUnit(Math.abs(forecast.gapToTarget), kr.unit)}`
          }
          hint={
            kr.direction === 'decrease'
              ? 'positivo = acima da meta'
              : 'positivo = abaixo da meta'
          }
          valueClassName={
            forecast.gapToTarget == null || forecast.gapToTarget === 0
              ? undefined
              : forecast.gapToTarget > 0
                ? status.text
                : 'text-brand-navy'
          }
        />
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  accent,
  valueClassName,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
  valueClassName?: string;
}) {
  return (
    <div className="rounded-xl border border-brand-navy/10 bg-brand-cream/40 p-4">
      <p className="text-xs uppercase tracking-wider text-brand-navy-soft">{label}</p>
      <p
        className={clsx(
          'mt-1 text-xl font-semibold tabular-nums',
          valueClassName ?? (accent ? 'text-brand-orange' : 'text-brand-navy'),
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-brand-navy-soft">{hint}</p>}
    </div>
  );
}

function StatusCard({
  label,
  monthsWithData,
  ring,
  bg,
  dot,
}: {
  label: string;
  monthsWithData: number;
  ring: string;
  bg: string;
  dot: string;
}) {
  return (
    <div className={clsx('rounded-xl p-4 ring-1', bg, ring)}>
      <p className="text-xs uppercase tracking-wider text-brand-navy-soft">Status</p>
      <div className="mt-1 flex items-center gap-2">
        <span className={clsx('inline-block size-2.5 rounded-full', dot)} />
        <span className="text-xl font-semibold text-brand-navy">{label}</span>
      </div>
      <p className="mt-0.5 text-xs text-brand-navy-soft">
        {monthsWithData === 0
          ? 'aguardando lançamentos'
          : `baseado em ${monthsWithData} ${monthsWithData === 1 ? 'mês' : 'meses'}`}
      </p>
    </div>
  );
}
