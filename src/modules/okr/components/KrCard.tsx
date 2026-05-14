import clsx from 'clsx';
import type { KeyResult, Objective } from '@/db/schema';
import { useActuals } from '../hooks/useActuals';
import { computeForecast, type ForecastStatus } from '../lib/forecast';
import { formatUnit } from '../lib/units';
import { Sparkline } from './Sparkline';

const TYPE_LABEL = {
  finops_aws: 'AWS',
  finops_mainframe: 'Mainframe',
  custom: 'Custom',
} as const;

const STATUS_META: Record<
  ForecastStatus,
  { label: string; dot: string; ring: string; text: string }
> = {
  on_target: {
    label: 'No alvo',
    dot: 'bg-brand-navy',
    ring: 'ring-brand-navy/20',
    text: 'text-brand-navy',
  },
  attention: {
    label: 'Atenção',
    dot: 'bg-brand-orange',
    ring: 'ring-brand-orange/40',
    text: 'text-brand-navy',
  },
  risk: {
    label: 'Em risco',
    dot: 'bg-brand-danger',
    ring: 'ring-brand-danger/40',
    text: 'text-brand-danger',
  },
  unknown: {
    label: 'Sem dados',
    dot: 'bg-brand-navy-soft/40',
    ring: 'ring-brand-navy/10',
    text: 'text-brand-navy-soft',
  },
};

type KrCardProps = {
  kr: KeyResult;
  objective?: Objective;
  year: number;
  onOpen: () => void;
};

export function KrCard({ kr, objective, year, onOpen }: KrCardProps) {
  const { entries } = useActuals(kr.id ?? null, year);
  const forecast = computeForecast({
    actuals: entries,
    targetCents: kr.targetValue,
    direction: kr.direction,
  });
  const status = STATUS_META[forecast.status];

  return (
    <button
      type="button"
      onClick={onOpen}
      className={clsx(
        'flex flex-col gap-3 rounded-2xl bg-brand-white p-5 text-left shadow-sm ring-1 transition hover:ring-brand-orange/40',
        status.ring,
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded bg-brand-orange-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-navy">
              {TYPE_LABEL[kr.krType]}
            </span>
            {objective && (
              <span className="truncate text-xs text-brand-navy-soft">{objective.title}</span>
            )}
          </div>
          <p className="mt-1 truncate font-semibold text-brand-navy">{kr.title}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className={clsx('inline-block size-2 rounded-full', status.dot)} />
          <span className={clsx('text-xs font-medium', status.text)}>{status.label}</span>
        </div>
      </header>

      <Sparkline kr={kr} year={year} />

      <dl className="grid grid-cols-3 gap-2 text-xs">
        <Stat label="YTD" value={formatUnit(forecast.ytdActual, kr.unit)} />
        <Stat label="Meta" value={formatUnit(kr.targetValue, kr.unit)} />
        <Stat
          label="Run-rate"
          value={forecast.runRate == null ? '—' : formatUnit(forecast.runRate, kr.unit)}
        />
      </dl>
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wider text-brand-navy-soft">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums text-brand-navy">{value}</dd>
    </div>
  );
}
