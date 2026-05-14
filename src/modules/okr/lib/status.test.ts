import { describe, expect, it } from 'vitest';
import type { KeyResult } from '@/db/schema';
import { cellStatus, defaultMonthlyTarget, monthlyTargetFor, ytdTargetFor } from './status';

function kr(over: Partial<KeyResult> = {}): KeyResult {
  return {
    id: 1,
    objectiveId: 1,
    title: 'KR',
    krType: 'finops_aws',
    unit: 'BRL',
    direction: 'decrease',
    baselineValue: 0,
    baselineYear: 2025,
    targetValue: 120_000_00,
    fyfValue: 120_000_00,
    ...over,
  };
}

describe('status — cellStatus (direction: decrease)', () => {
  const target = 100_00; // R$ 100,00

  it('valor ausente é neutro', () => {
    expect(cellStatus(null, target, 'decrease')).toBe('neutral');
    expect(cellStatus(undefined, target, 'decrease')).toBe('neutral');
  });

  it('igual ou abaixo da meta é "no alvo"', () => {
    expect(cellStatus(target, target, 'decrease')).toBe('on_target');
    expect(cellStatus(target - 1, target, 'decrease')).toBe('on_target');
    expect(cellStatus(0, target, 'decrease')).toBe('on_target');
  });

  it('até 5% acima da meta é "atenção"', () => {
    expect(cellStatus(target + 1, target, 'decrease')).toBe('attention');
    expect(cellStatus(105_00, target, 'decrease')).toBe('attention');
  });

  it('mais que 5% acima da meta é "risco"', () => {
    expect(cellStatus(105_01, target, 'decrease')).toBe('risk');
    expect(cellStatus(200_00, target, 'decrease')).toBe('risk');
  });
});

describe('status — cellStatus (direction: increase)', () => {
  const target = 100_00;

  it('igual ou acima da meta é "no alvo"', () => {
    expect(cellStatus(target, target, 'increase')).toBe('on_target');
    expect(cellStatus(200_00, target, 'increase')).toBe('on_target');
  });

  it('até 5% abaixo da meta é "atenção"', () => {
    expect(cellStatus(95_00, target, 'increase')).toBe('attention');
    expect(cellStatus(99_99, target, 'increase')).toBe('attention');
  });

  it('mais que 5% abaixo da meta é "risco"', () => {
    expect(cellStatus(94_99, target, 'increase')).toBe('risk');
    expect(cellStatus(0, target, 'increase')).toBe('risk');
  });
});

describe('status — defaultMonthlyTarget', () => {
  it('divide por 12 e arredonda', () => {
    expect(defaultMonthlyTarget(120_000_00)).toBe(10_000_00);
    expect(defaultMonthlyTarget(100)).toBe(8);
  });
});

describe('status — monthlyTargetFor', () => {
  it('sem overrides: devolve default (annual / 12)', () => {
    const k = kr({ targetValue: 120_000_00 });
    expect(monthlyTargetFor(k, 1)).toBe(10_000_00);
    expect(monthlyTargetFor(k, 12)).toBe(10_000_00);
  });

  it('override em um mês: outros meses ficam no default', () => {
    const k = kr({ targetValue: 120_000_00, monthlyTargets: { '3': 5_000_00 } });
    expect(monthlyTargetFor(k, 3)).toBe(5_000_00);
    expect(monthlyTargetFor(k, 4)).toBe(10_000_00);
  });
});

describe('status — ytdTargetFor', () => {
  it('soma metas mensais efetivas até N meses', () => {
    const k = kr({ targetValue: 120_000_00 });
    expect(ytdTargetFor(k, 1)).toBe(10_000_00);
    expect(ytdTargetFor(k, 6)).toBe(60_000_00);
    expect(ytdTargetFor(k, 12)).toBe(120_000_00);
  });

  it('considera overrides ao somar', () => {
    const k = kr({
      targetValue: 120_000_00,
      monthlyTargets: { '1': 20_000_00, '2': 0 },
    });
    expect(ytdTargetFor(k, 2)).toBe(20_000_00);
    expect(ytdTargetFor(k, 3)).toBe(20_000_00 + 10_000_00);
  });
});
