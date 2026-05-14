import { describe, expect, it } from 'vitest';
import type { ActualEntry, KeyResult } from '@/db/schema';
import { computeConsolidatedFinops, isFinops } from './consolidated';

function kr(over: Partial<KeyResult>): KeyResult {
  return {
    id: 1,
    objectiveId: 1,
    title: 'KR',
    krType: 'finops_aws',
    unit: 'BRL',
    direction: 'decrease',
    baselineValue: 100,
    baselineYear: 2025,
    targetValue: 80,
    fyfValue: 90,
    ...over,
  };
}

function entry(month: number, value: number, keyResultId = 1): ActualEntry {
  return {
    keyResultId,
    periodYear: 2026,
    periodMonth: month,
    value,
    createdAt: '2026-01-01',
  };
}

describe('consolidated — isFinops', () => {
  it('aceita AWS e Mainframe, rejeita custom', () => {
    expect(isFinops({ krType: 'finops_aws' })).toBe(true);
    expect(isFinops({ krType: 'finops_mainframe' })).toBe(true);
    expect(isFinops({ krType: 'custom' })).toBe(false);
  });
});

describe('consolidated — computeConsolidatedFinops', () => {
  it('sem KRs FinOps: estado unknown e tudo zerado', () => {
    const r = computeConsolidatedFinops([], {});
    expect(r).toEqual({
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
    });
  });

  it('agrega orçado quando KRs FinOps têm budgetValue', () => {
    const krs = [
      kr({ id: 1, krType: 'finops_aws', targetValue: 100, budgetValue: 90 }),
      kr({ id: 2, krType: 'finops_mainframe', targetValue: 200, budgetValue: 180 }),
      kr({ id: 3, krType: 'finops_aws', targetValue: 50 }), // sem orçado
    ];
    const r = computeConsolidatedFinops(krs, {});
    expect(r.budget).toBe(270);
    expect(r.krsWithBudget).toBe(2);
    expect(r.totalKrs).toBe(3);
  });

  it('ignora KRs custom no agregado', () => {
    const krs = [
      kr({ id: 1, krType: 'finops_aws', targetValue: 100 }),
      kr({ id: 2, krType: 'custom', targetValue: 999 }),
    ];
    const r = computeConsolidatedFinops(krs, {});
    expect(r.totalKrs).toBe(1);
    expect(r.target).toBe(100);
  });

  it('soma baseline/meta/FYF mesmo sem dados; status unknown se nenhum KR tem lançamento', () => {
    const krs = [
      kr({ id: 1, baselineValue: 100, targetValue: 80, fyfValue: 90 }),
      kr({ id: 2, krType: 'finops_mainframe', baselineValue: 200, targetValue: 160, fyfValue: 180 }),
    ];
    const r = computeConsolidatedFinops(krs, {});
    expect(r.totalKrs).toBe(2);
    expect(r.krsWithData).toBe(0);
    expect(r.baseline).toBe(300);
    expect(r.target).toBe(240);
    expect(r.fyf).toBe(180 + 90);
    expect(r.status).toBe('unknown');
    expect(r.runRate).toBeNull();
  });

  it('1 KR com dados na meta: status on_target', () => {
    const krs = [kr({ id: 1, targetValue: 120_000_00 })];
    const actuals = { 1: [entry(1, 10_000_00, 1)] };
    const r = computeConsolidatedFinops(krs, actuals);
    expect(r.krsWithData).toBe(1);
    expect(r.ytdActual).toBe(10_000_00);
    expect(r.runRate).toBe(120_000_00);
    expect(r.gapToTarget).toBe(0);
    expect(r.status).toBe('on_target');
  });

  it('2 KRs: um no alvo, outro estourando 20% → status agregado é risk', () => {
    const krs = [
      kr({ id: 1, krType: 'finops_aws', targetValue: 120_000_00 }),
      kr({ id: 2, krType: 'finops_mainframe', targetValue: 120_000_00 }),
    ];
    const actuals = {
      // KR 1 na meta: run-rate = 120_000_00
      1: [entry(1, 10_000_00, 1)],
      // KR 2 20% acima da meta: run-rate = 144_000_00
      2: [entry(1, 12_000_00, 2)],
    };
    const r = computeConsolidatedFinops(krs, actuals);
    expect(r.krsWithData).toBe(2);
    // Soma run-rates = 264_000_00, meta = 240_000_00 → gap = 24_000_00 → 10% acima → risk
    expect(r.runRate).toBe(264_000_00);
    expect(r.status).toBe('risk');
  });

  it('um KR sem dados não afeta o YTD nem run-rate, mas conta no totalKrs', () => {
    const krs = [
      kr({ id: 1, krType: 'finops_aws', targetValue: 120_000_00 }),
      kr({ id: 2, krType: 'finops_mainframe', targetValue: 240_000_00 }),
    ];
    const actuals = { 1: [entry(1, 10_000_00, 1)] };
    const r = computeConsolidatedFinops(krs, actuals);
    expect(r.totalKrs).toBe(2);
    expect(r.krsWithData).toBe(1);
    expect(r.ytdActual).toBe(10_000_00);
    expect(r.runRate).toBe(120_000_00);
  });
});
