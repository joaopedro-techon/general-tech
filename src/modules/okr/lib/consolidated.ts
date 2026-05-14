import type { ActualEntry, KeyResult, KrType } from '@/db/schema';
import { computeForecast, type ForecastStatus } from './forecast';

const FINOPS_TYPES: KrType[] = ['finops_aws', 'finops_mainframe'];
const ATTENTION_THRESHOLD = 0.05;

export function isFinops(kr: Pick<KeyResult, 'krType'>): boolean {
  return FINOPS_TYPES.includes(kr.krType);
}

export type ConsolidatedFinops = {
  totalKrs: number;
  krsWithData: number;
  baseline: number;
  target: number;
  fyf: number;
  /** Soma dos orçados dos KRs FinOps que têm `budgetValue` definido (centavos). */
  budget: number;
  /** Quantos dos KRs FinOps têm orçado cadastrado. */
  krsWithBudget: number;
  ytdActual: number;
  /** Soma das projeções (run-rate) dos KRs com dados, em centavos. `null` se nenhum KR tem dados. */
  runRate: number | null;
  /** runRate - target. `null` se runRate `null`. */
  gapToTarget: number | null;
  status: ForecastStatus;
};

/**
 * Consolida os KRs FinOps de um ano. Soma baseline/meta/FYF sobre todos os KRs FinOps;
 * soma YTD e run-rate apenas sobre os que têm lançamentos.
 *
 * Direção é sempre `decrease` para FinOps (forçada no form da Fase 2).
 */
export function computeConsolidatedFinops(
  krs: KeyResult[],
  actualsByKr: Record<number, ActualEntry[]>,
): ConsolidatedFinops {
  const finopsKrs = krs.filter(isFinops);
  const totalKrs = finopsKrs.length;

  if (totalKrs === 0) {
    return {
      totalKrs: 0,
      krsWithData: 0,
      baseline: 0,
      target: 0,
      fyf: 0,
      budget: 0,
      krsWithBudget: 0,
      ytdActual: 0,
      runRate: null,
      gapToTarget: null,
      status: 'unknown',
    };
  }

  let baseline = 0;
  let target = 0;
  let fyf = 0;
  let budget = 0;
  let krsWithBudget = 0;
  let ytdActual = 0;
  let runRateSum = 0;
  let krsWithData = 0;

  for (const kr of finopsKrs) {
    baseline += kr.baselineValue;
    target += kr.targetValue;
    fyf += kr.fyfValue;
    if (kr.budgetValue != null) {
      budget += kr.budgetValue;
      krsWithBudget++;
    }

    const actuals = (kr.id != null ? actualsByKr[kr.id] : undefined) ?? [];
    const f = computeForecast({
      actuals,
      targetCents: kr.targetValue,
      direction: kr.direction,
    });
    if (f.monthsWithData > 0 && f.runRate != null) {
      runRateSum += f.runRate;
      ytdActual += f.ytdActual;
      krsWithData++;
    }
  }

  if (krsWithData === 0) {
    return {
      totalKrs,
      krsWithData: 0,
      baseline,
      target,
      fyf,
      budget,
      krsWithBudget,
      ytdActual: 0,
      runRate: null,
      gapToTarget: null,
      status: 'unknown',
    };
  }

  const gap = runRateSum - target;
  let status: ForecastStatus;
  if (gap <= 0) status = 'on_target';
  else if (gap <= ATTENTION_THRESHOLD * target) status = 'attention';
  else status = 'risk';

  return {
    totalKrs,
    krsWithData,
    baseline,
    target,
    fyf,
    budget,
    krsWithBudget,
    ytdActual,
    runRate: runRateSum,
    gapToTarget: gap,
    status,
  };
}
