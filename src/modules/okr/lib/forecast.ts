import type { ActualEntry, Direction } from '@/db/schema';

export type ForecastStatus = 'on_target' | 'attention' | 'risk' | 'unknown';

const ATTENTION_THRESHOLD = 0.05;

export type Forecast = {
  monthsWithData: number;
  ytdActual: number;
  /** Projeção anualizada baseada na média mensal do YTD, em centavos. `null` se ainda não há dados. */
  runRate: number | null;
  /** Distância do run-rate em relação à meta, em centavos. Sinal positivo = pior. `null` se sem dados. */
  gapToTarget: number | null;
  status: ForecastStatus;
};

export function computeForecast({
  actuals,
  targetCents,
  direction,
}: {
  actuals: ActualEntry[];
  targetCents: number;
  direction: Direction;
}): Forecast {
  const monthsWithData = actuals.length;
  const ytdActual = actuals.reduce((sum, e) => sum + e.value, 0);

  if (monthsWithData === 0 || targetCents <= 0) {
    return {
      monthsWithData,
      ytdActual,
      runRate: null,
      gapToTarget: null,
      status: 'unknown',
    };
  }

  const runRateExact = (ytdActual / monthsWithData) * 12;
  const gapExact =
    direction === 'decrease' ? runRateExact - targetCents : targetCents - runRateExact;

  let status: ForecastStatus;
  if (gapExact <= 0) status = 'on_target';
  else if (gapExact <= ATTENTION_THRESHOLD * targetCents) status = 'attention';
  else status = 'risk';

  return {
    monthsWithData,
    ytdActual,
    runRate: Math.round(runRateExact),
    gapToTarget: Math.round(gapExact),
    status,
  };
}

export type ChartPoint = {
  month: string;
  monthIdx: number;
  /** Meta acumulada (centavos) — sempre presente. */
  target: number;
  /** Realizado acumulado (centavos) — `null` em meses sem lançamento. */
  actual: number | null;
  /** FYF acumulado (centavos) — sempre presente. */
  fyf: number;
  /** Orçado acumulado (centavos) — `null` se o KR não tem orçado cadastrado. */
  budget: number | null;
};

const MONTH_LABELS = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

export function buildChartData({
  actuals,
  targetCents,
  fyfCents,
  budgetCents,
}: {
  actuals: ActualEntry[];
  targetCents: number;
  fyfCents: number;
  budgetCents?: number | null;
}): ChartPoint[] {
  const monthlyTarget = targetCents / 12;
  const monthlyFyf = fyfCents / 12;
  const monthlyBudget = budgetCents == null ? null : budgetCents / 12;

  const byMonth: Record<number, number> = {};
  for (const e of actuals) byMonth[e.periodMonth] = e.value;

  let runningActual = 0;
  return MONTH_LABELS.map((label, i) => {
    const m = i + 1;
    const monthValue = byMonth[m];
    if (monthValue != null) runningActual += monthValue;
    return {
      month: label,
      monthIdx: m,
      target: Math.round(monthlyTarget * m),
      actual: monthValue != null ? runningActual : null,
      fyf: Math.round(monthlyFyf * m),
      budget: monthlyBudget == null ? null : Math.round(monthlyBudget * m),
    };
  });
}
