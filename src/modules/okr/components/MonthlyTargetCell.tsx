import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { parseToCents } from '../lib/money';
import { formatUnitNumber } from '../lib/units';

type MonthlyTargetCellProps = {
  defaultCents: number;
  overrideCents: number | undefined;
  unit: string;
  onCommit: (cents: number | null) => Promise<void>;
};

/**
 * Célula editável para a meta mensal de um KR.
 *
 * - Se há override salvo, mostra o override (com destaque visual).
 * - Se não, mostra o default (meta anual ÷ 12) em cor sutil.
 * - Ao limpar o input OU digitar o mesmo valor do default, remove o override.
 */
export function MonthlyTargetCell({
  defaultCents,
  overrideCents,
  unit,
  onCommit,
}: MonthlyTargetCellProps) {
  const effective = overrideCents ?? defaultCents;
  const [text, setText] = useState(formatUnitNumber(effective, unit));
  const [invalid, setInvalid] = useState(false);
  const focused = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focused.current) return;
    setText(formatUnitNumber(effective, unit));
    setInvalid(false);
  }, [effective, unit]);

  async function commit() {
    const trimmed = text.trim();
    if (trimmed === '') {
      setInvalid(false);
      setText(formatUnitNumber(defaultCents, unit));
      if (overrideCents != null) await onCommit(null);
      return;
    }
    const cents = parseToCents(trimmed);
    if (cents == null || cents < 0) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setText(formatUnitNumber(cents, unit));
    if (cents === defaultCents) {
      if (overrideCents != null) await onCommit(null);
      return;
    }
    if (cents !== overrideCents) await onCommit(cents);
  }

  const isOverride = overrideCents != null;

  return (
    <div className="relative">
      <input
        ref={inputRef}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (invalid) setInvalid(false);
        }}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={async () => {
          focused.current = false;
          await commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setText(formatUnitNumber(effective, unit));
            setInvalid(false);
            e.currentTarget.blur();
          }
        }}
        inputMode="decimal"
        title={
          isOverride
            ? `Meta customizada (default: ${formatUnitNumber(defaultCents, unit)})`
            : 'Meta default — clique para editar'
        }
        className={clsx(
          'w-full rounded-md px-2 py-1.5 text-right text-sm tabular-nums transition focus:outline-none focus:ring-2 focus:ring-brand-orange/40',
          invalid
            ? 'ring-1 ring-brand-danger bg-brand-danger/10'
            : isOverride
              ? 'ring-1 ring-brand-orange/40 bg-brand-orange/5 text-brand-navy font-medium'
              : 'ring-1 ring-transparent bg-transparent text-brand-navy-soft hover:ring-brand-navy/10',
        )}
      />
      {isOverride && (
        <span
          aria-hidden
          className="pointer-events-none absolute right-1 top-1 size-1.5 rounded-full bg-brand-orange"
        />
      )}
    </div>
  );
}
