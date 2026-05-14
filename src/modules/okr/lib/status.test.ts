import { describe, expect, it } from 'vitest';
import { cellStatus, monthlyTargetFor } from './status';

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

describe('status — monthlyTargetFor', () => {
  it('divide por 12 e arredonda', () => {
    expect(monthlyTargetFor(120_000_00)).toBe(10_000_00);
    expect(monthlyTargetFor(100)).toBe(8);
  });
});
