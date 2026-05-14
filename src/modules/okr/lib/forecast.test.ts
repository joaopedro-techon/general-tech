import { describe, expect, it } from 'vitest';
import type { ActualEntry } from '@/db/schema';
import { buildChartData, computeForecast } from './forecast';

function entry(month: number, value: number): ActualEntry {
  return {
    keyResultId: 1,
    periodYear: 2026,
    periodMonth: month,
    value,
    createdAt: '2026-01-01',
  };
}

const TARGET = 120_000_00; // R$ 120.000,00 ano (R$ 10.000,00/mês)

describe('forecast — computeForecast (direction: decrease)', () => {
  it('0 meses lançados: status unknown e nulls', () => {
    const f = computeForecast({ actuals: [], targetCents: TARGET, direction: 'decrease' });
    expect(f).toEqual({
      monthsWithData: 0,
      ytdActual: 0,
      runRate: null,
      gapToTarget: null,
      status: 'unknown',
    });
  });

  it('1 mês na meta: status on_target', () => {
    const f = computeForecast({
      actuals: [entry(1, 10_000_00)],
      targetCents: TARGET,
      direction: 'decrease',
    });
    expect(f.runRate).toBe(120_000_00);
    expect(f.gapToTarget).toBe(0);
    expect(f.status).toBe('on_target');
  });

  it('1 mês ligeiramente acima (≤ 5%): status attention', () => {
    const f = computeForecast({
      actuals: [entry(1, 10_400_00)],
      targetCents: TARGET,
      direction: 'decrease',
    });
    expect(f.status).toBe('attention');
  });

  it('1 mês muito acima (> 5%): status risk', () => {
    const f = computeForecast({
      actuals: [entry(1, 11_000_00)],
      targetCents: TARGET,
      direction: 'decrease',
    });
    expect(f.status).toBe('risk');
  });

  it('6 meses na média: projeção bate o ano', () => {
    const actuals = [1, 2, 3, 4, 5, 6].map((m) => entry(m, 10_000_00));
    const f = computeForecast({ actuals, targetCents: TARGET, direction: 'decrease' });
    expect(f.monthsWithData).toBe(6);
    expect(f.ytdActual).toBe(60_000_00);
    expect(f.runRate).toBe(120_000_00);
    expect(f.status).toBe('on_target');
  });

  it('12 meses lançados: run-rate == YTD', () => {
    const actuals = Array.from({ length: 12 }, (_, i) => entry(i + 1, 10_000_00));
    const f = computeForecast({ actuals, targetCents: TARGET, direction: 'decrease' });
    expect(f.monthsWithData).toBe(12);
    expect(f.ytdActual).toBe(120_000_00);
    expect(f.runRate).toBe(120_000_00);
    expect(f.status).toBe('on_target');
  });
});

describe('forecast — computeForecast (direction: increase)', () => {
  it('1 mês abaixo da meta: status risk', () => {
    const f = computeForecast({
      actuals: [entry(1, 5_000_00)],
      targetCents: TARGET,
      direction: 'increase',
    });
    expect(f.status).toBe('risk');
  });

  it('1 mês acima da meta: status on_target', () => {
    const f = computeForecast({
      actuals: [entry(1, 12_000_00)],
      targetCents: TARGET,
      direction: 'increase',
    });
    expect(f.status).toBe('on_target');
  });
});

describe('forecast — buildChartData', () => {
  const TARGET_YEAR = 120_000_00;
  const FYF = 132_000_00;

  it('produz 12 pontos com meta e fyf sempre presentes', () => {
    const data = buildChartData({ actuals: [], targetCents: TARGET_YEAR, fyfCents: FYF });
    expect(data).toHaveLength(12);
    expect(data[0]).toMatchObject({ month: 'Jan', monthIdx: 1, target: 10_000_00, fyf: 11_000_00, actual: null });
    expect(data[11]).toMatchObject({ month: 'Dez', monthIdx: 12, target: 120_000_00, fyf: 132_000_00, actual: null });
  });

  it('realizado acumulado só plota em meses com lançamento; soma valores anteriores', () => {
    const actuals = [entry(1, 9_000_00), entry(3, 11_000_00)];
    const data = buildChartData({ actuals, targetCents: TARGET_YEAR, fyfCents: FYF });
    expect(data[0]?.actual).toBe(9_000_00);
    expect(data[1]?.actual).toBeNull();
    expect(data[2]?.actual).toBe(20_000_00); // Jan + Mar
    expect(data[3]?.actual).toBeNull();
  });
});
