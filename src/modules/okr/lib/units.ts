/**
 * Catálogo de unidades suportadas em um KR.
 *
 * Persistência: todos os valores numéricos do KR (baseline, meta, FYF, actuals,
 * monthlyTargets) são armazenados em **centésimos da unidade** (inteiro). Para
 * BRL/USD/EUR isso são centavos; para MIPS/COUNT/HOURS/PERCENT é o valor × 100.
 * Os formatadores abaixo dividem por 100 e respeitam o número de casas decimais
 * apropriado para a unidade.
 */

export type UnitCode =
  | 'BRL'
  | 'USD'
  | 'EUR'
  | 'MIPS'
  | 'COUNT'
  | 'PERCENT'
  | 'HOURS';

export type UnitConfig = {
  code: UnitCode;
  label: string;
  prefix?: string;
  suffix?: string;
  decimals: number;
  locale: string;
};

export const UNITS: Record<UnitCode, UnitConfig> = {
  BRL: { code: 'BRL', label: 'Reais (R$)', prefix: 'R$ ', decimals: 2, locale: 'pt-BR' },
  USD: { code: 'USD', label: 'Dólar (US$)', prefix: 'US$ ', decimals: 2, locale: 'en-US' },
  EUR: { code: 'EUR', label: 'Euro (€)', prefix: '€ ', decimals: 2, locale: 'de-DE' },
  MIPS: { code: 'MIPS', label: 'MIPS', suffix: ' MIPS', decimals: 0, locale: 'pt-BR' },
  COUNT: { code: 'COUNT', label: 'Quantidade', decimals: 0, locale: 'pt-BR' },
  PERCENT: { code: 'PERCENT', label: 'Percentual (%)', suffix: '%', decimals: 2, locale: 'pt-BR' },
  HOURS: { code: 'HOURS', label: 'Horas (h)', suffix: ' h', decimals: 1, locale: 'pt-BR' },
};

export const UNIT_OPTIONS = Object.values(UNITS);

export function getUnit(code: string | undefined | null): UnitConfig {
  if (!code) return UNITS.BRL;
  return (UNITS as Record<string, UnitConfig>)[code] ?? UNITS.BRL;
}

/** Formata centésimos como número + prefixo/sufixo da unidade. */
export function formatUnit(cents: number, code: string): string {
  const u = getUnit(code);
  const fmt = new Intl.NumberFormat(u.locale, {
    minimumFractionDigits: u.decimals,
    maximumFractionDigits: u.decimals,
  });
  return `${u.prefix ?? ''}${fmt.format(cents / 100)}${u.suffix ?? ''}`;
}

/** Sem prefixo/sufixo — útil em inputs editáveis. */
export function formatUnitNumber(cents: number, code: string): string {
  const u = getUnit(code);
  const fmt = new Intl.NumberFormat(u.locale, {
    minimumFractionDigits: u.decimals,
    maximumFractionDigits: u.decimals,
  });
  return fmt.format(cents / 100);
}

/** Compacto, p/ eixos de gráfico. Ex.: "R$ 1,2M", "10K MIPS". */
export function formatUnitCompact(cents: number, code: string): string {
  const u = getUnit(code);
  const fmt = new Intl.NumberFormat(u.locale, {
    notation: 'compact',
    compactDisplay: 'short',
    maximumFractionDigits: 1,
  });
  return `${u.prefix ?? ''}${fmt.format(cents / 100)}${u.suffix ?? ''}`;
}
