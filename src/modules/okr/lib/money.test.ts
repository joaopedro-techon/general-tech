import { describe, expect, it } from 'vitest';
import { formatBRL, formatNumberBR, parseToCents } from './money';

describe('money — parseToCents', () => {
  it.each([
    ['1200000', 120_000_000],
    ['1200000.50', 120_000_050],
    ['1.200.000,50', 120_000_050],
    ['1200000,50', 120_000_050],
    ['R$ 1.200,00', 120_000],
    ['  500 ', 50_000],
    ['0', 0],
    ['0,01', 1],
  ])('"%s" → %i centavos', (input, expected) => {
    expect(parseToCents(input)).toBe(expected);
  });

  it.each(['', '   ', 'abc', ',', '.', '-'])('rejeita "%s"', (input) => {
    expect(parseToCents(input)).toBeNull();
  });

  it('arredonda centavos com precisão', () => {
    expect(parseToCents('1,005')).toBe(101);
    expect(parseToCents('0,999')).toBe(100);
  });
});

describe('money — formatBRL / formatNumberBR', () => {
  it('formata centavos como BRL', () => {
    expect(formatBRL(120_000_050)).toMatch(/1\.200\.000,50/);
    expect(formatBRL(0)).toMatch(/0,00/);
  });

  it('formato sem prefixo de moeda', () => {
    expect(formatNumberBR(120_000_050)).toBe('1.200.000,50');
  });
});
