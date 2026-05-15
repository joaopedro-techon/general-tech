import { describe, expect, it } from 'vitest';
import {
  isLateCompletion,
  taskStatus,
  todayIso,
  type TaskStatusInput,
} from './taskStatus';

const TODAY = '2026-05-14';

function t(over: Partial<TaskStatusInput> = {}): TaskStatusInput {
  return { ...over };
}

describe('taskStatus — precedência', () => {
  it('cancelledAt vence tudo (inclusive completedAt)', () => {
    expect(
      taskStatus(
        t({ cancelledAt: '2026-05-10', completedAt: '2026-05-12' }),
        TODAY,
      ),
    ).toBe('cancelled');
  });

  it('completedAt vence dueDate e startDate', () => {
    expect(
      taskStatus(
        t({
          startDate: '2026-01-01',
          dueDate: '2026-03-01',
          completedAt: '2026-04-01',
        }),
        TODAY,
      ),
    ).toBe('done');
  });

  it('dueDate vencida sem conclusão = atrasado, mesmo sem startDate', () => {
    expect(taskStatus(t({ dueDate: '2026-05-13' }), TODAY)).toBe('late');
  });
});

describe('taskStatus — sem datas / dates no futuro', () => {
  it('sem nenhuma data = não iniciado', () => {
    expect(taskStatus(t(), TODAY)).toBe('not_started');
  });

  it('startDate no futuro = não iniciado', () => {
    expect(taskStatus(t({ startDate: '2026-06-01' }), TODAY)).toBe('not_started');
  });

  it('startDate no futuro com dueDate também no futuro = não iniciado', () => {
    expect(
      taskStatus(t({ startDate: '2026-06-01', dueDate: '2026-08-01' }), TODAY),
    ).toBe('not_started');
  });

  it('dueDate no futuro sem startDate = não iniciado', () => {
    expect(taskStatus(t({ dueDate: '2026-08-01' }), TODAY)).toBe('not_started');
  });
});

describe('taskStatus — em andamento', () => {
  it('startDate hoje = em andamento', () => {
    expect(taskStatus(t({ startDate: TODAY }), TODAY)).toBe('in_progress');
  });

  it('startDate passada, sem dueDate = em andamento', () => {
    expect(taskStatus(t({ startDate: '2026-01-01' }), TODAY)).toBe('in_progress');
  });

  it('startDate passada, dueDate no futuro = em andamento', () => {
    expect(
      taskStatus(t({ startDate: '2026-01-01', dueDate: '2026-12-31' }), TODAY),
    ).toBe('in_progress');
  });
});

describe('taskStatus — atrasado', () => {
  it('dueDate ontem = atrasado', () => {
    expect(taskStatus(t({ dueDate: '2026-05-13' }), TODAY)).toBe('late');
  });

  it('dueDate igual a hoje NÃO é atrasada (ainda dá tempo)', () => {
    expect(taskStatus(t({ startDate: '2026-01-01', dueDate: TODAY }), TODAY)).toBe(
      'in_progress',
    );
    expect(taskStatus(t({ dueDate: TODAY }), TODAY)).toBe('not_started');
  });
});

describe('taskStatus — concluído', () => {
  it('completedAt antes da dueDate = concluído', () => {
    expect(
      taskStatus(t({ dueDate: '2026-06-01', completedAt: '2026-05-10' }), TODAY),
    ).toBe('done');
  });

  it('completedAt depois da dueDate = concluído (não atrasado)', () => {
    expect(
      taskStatus(t({ dueDate: '2026-03-01', completedAt: '2026-04-01' }), TODAY),
    ).toBe('done');
  });

  it('completedAt sem dueDate = concluído', () => {
    expect(taskStatus(t({ completedAt: '2026-04-01' }), TODAY)).toBe('done');
  });
});

describe('isLateCompletion', () => {
  it('completedAt > dueDate = true', () => {
    expect(
      isLateCompletion({ dueDate: '2026-03-01', completedAt: '2026-04-01' }),
    ).toBe(true);
  });

  it('completedAt <= dueDate = false', () => {
    expect(
      isLateCompletion({ dueDate: '2026-04-01', completedAt: '2026-04-01' }),
    ).toBe(false);
    expect(
      isLateCompletion({ dueDate: '2026-04-01', completedAt: '2026-03-15' }),
    ).toBe(false);
  });

  it('falta completedAt ou dueDate = false', () => {
    expect(isLateCompletion({ completedAt: '2026-04-01' })).toBe(false);
    expect(isLateCompletion({ dueDate: '2026-04-01' })).toBe(false);
    expect(isLateCompletion({})).toBe(false);
  });

  it('cancelada nunca é "late completion"', () => {
    expect(
      isLateCompletion({
        dueDate: '2026-03-01',
        completedAt: '2026-04-01',
        cancelledAt: '2026-04-02',
      }),
    ).toBe(false);
  });
});

describe('todayIso', () => {
  it('formata Y-M-D com zero-padding', () => {
    expect(todayIso(new Date(2026, 0, 3))).toBe('2026-01-03');
    expect(todayIso(new Date(2026, 11, 31))).toBe('2026-12-31');
  });
});
