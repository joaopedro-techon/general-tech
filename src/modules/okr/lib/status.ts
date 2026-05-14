import type { Direction, KeyResult } from '@/db/schema';

export type CellStatus = 'on_target' | 'attention' | 'risk' | 'neutral';

const ATTENTION_THRESHOLD = 0.05;

/**
 * Compara um valor realizado mensal com a meta mensal e devolve o status.
 *
 * Para direction = 'decrease' (típico FinOps): realizado acima da meta é ruim.
 * Para direction = 'increase':                  realizado abaixo da meta é ruim.
 *
 * Margem de atenção: até 5% pior que a meta vira "attention", acima disso "risk".
 */
export function cellStatus(
  actualCents: number | null | undefined,
  monthlyTargetCents: number,
  direction: Direction,
): CellStatus {
  if (actualCents == null) return 'neutral';
  if (monthlyTargetCents <= 0) return 'neutral';

  const overshoot =
    direction === 'decrease'
      ? actualCents - monthlyTargetCents
      : monthlyTargetCents - actualCents;

  if (overshoot <= 0) return 'on_target';
  if (overshoot <= ATTENTION_THRESHOLD * monthlyTargetCents) return 'attention';
  return 'risk';
}

/** Meta mensal default (sem override) = meta anual / 12, arredondada. */
export function defaultMonthlyTarget(annualTargetCents: number): number {
  return Math.round(annualTargetCents / 12);
}

/**
 * Meta mensal efetiva: usa o override em `kr.monthlyTargets[month]` se existir;
 * caso contrário, devolve o default `targetValue / 12`.
 */
export function monthlyTargetFor(
  kr: Pick<KeyResult, 'targetValue' | 'monthlyTargets'>,
  month: number,
): number {
  const override = kr.monthlyTargets?.[String(month)];
  if (typeof override === 'number') return override;
  return defaultMonthlyTarget(kr.targetValue);
}

/** Soma das metas mensais efetivas para o ano (substitui `targetValue` em YTD). */
export function ytdTargetFor(
  kr: Pick<KeyResult, 'targetValue' | 'monthlyTargets'>,
  monthsCount: number,
): number {
  let total = 0;
  for (let m = 1; m <= monthsCount; m++) total += monthlyTargetFor(kr, m);
  return total;
}
