import type { Direction } from '@/db/schema';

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

/**
 * Meta mensal default = meta anual / 12 (em centavos, arredondada).
 * Em fases futuras poderá ser por mês.
 */
export function monthlyTargetFor(annualTargetCents: number): number {
  return Math.round(annualTargetCents / 12);
}
