/**
 * Dinheiro é sempre persistido em centavos (inteiro). Estes helpers convertem
 * para/de o que o usuário digita em reais (com vírgula ou ponto decimal).
 */

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const BRL_NUMBER_FORMATTER = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatBRL(cents: number): string {
  return BRL_FORMATTER.format(cents / 100);
}

/** Formata sem o "R$" — útil para inputs editáveis. */
export function formatNumberBR(cents: number): string {
  return BRL_NUMBER_FORMATTER.format(cents / 100);
}

/**
 * Aceita o que o usuário tipicamente digita: "1.200.000,50", "1200000.50",
 * "1200000", "R$ 1.200,00". Retorna centavos ou null se não conseguir parsear.
 *
 * Parseia via string (sem multiplicar floats) para evitar artefatos de IEEE 754.
 * Arredondamento: olha o 3º dígito decimal — se ≥ 5, soma 1 centavo.
 */
export function parseToCents(input: string): number | null {
  if (typeof input !== 'string') return null;

  const cleaned = input.replace(/[^\d,.-]/g, '').trim();
  if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === ',') {
    return null;
  }

  const sign = cleaned.startsWith('-') ? -1 : 1;
  const unsigned = cleaned.replace(/-/g, '');
  if (unsigned === '') return null;

  // Detecta separador decimal: o último entre . ou , é o decimal.
  const lastComma = unsigned.lastIndexOf(',');
  const lastDot = unsigned.lastIndexOf('.');
  const decimalIdx = Math.max(lastComma, lastDot);

  let intPart: string;
  let decPart: string;
  if (decimalIdx === -1) {
    intPart = unsigned;
    decPart = '';
  } else {
    intPart = unsigned.slice(0, decimalIdx).replace(/[.,]/g, '');
    decPart = unsigned.slice(decimalIdx + 1);
  }

  if (intPart === '' && decPart === '') return null;
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(decPart)) return null;

  const decPadded = (decPart + '000').slice(0, 3); // 3 dígitos: dois centavos + um para arredondar
  const decTwo = decPadded.slice(0, 2);
  const roundUp = Number(decPadded[2]) >= 5 ? 1 : 0;

  const intValue = intPart === '' ? 0 : Number(intPart);
  if (!Number.isSafeInteger(intValue)) return null;

  const cents = intValue * 100 + Number(decTwo) + roundUp;
  return sign * cents;
}
