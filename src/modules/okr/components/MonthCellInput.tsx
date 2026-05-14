import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import type { CellStatus } from '../lib/status';
import { parseToCents } from '../lib/money';
import { formatUnitNumber } from '../lib/units';

type MonthCellInputProps = {
  valueCents: number | null;
  status: CellStatus;
  unit: string;
  onCommit: (cents: number | null) => Promise<void>;
  className?: string;
  align?: 'left' | 'right';
};

const STATUS_RING: Record<CellStatus, string> = {
  on_target: 'ring-1 ring-brand-navy/30 bg-brand-navy/5',
  attention: 'ring-1 ring-brand-orange/60 bg-brand-orange/15',
  risk: 'ring-1 ring-brand-danger/60 bg-brand-danger/10',
  neutral: 'ring-1 ring-brand-navy/10 bg-brand-white',
};

export function MonthCellInput({
  valueCents,
  status,
  unit,
  onCommit,
  className,
  align = 'right',
}: MonthCellInputProps) {
  const [text, setText] = useState(valueCents == null ? '' : formatUnitNumber(valueCents, unit));
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const focused = useRef(false);

  useEffect(() => {
    if (focused.current) return;
    setText(valueCents == null ? '' : formatUnitNumber(valueCents, unit));
    setInvalid(false);
  }, [valueCents, unit]);

  async function commit() {
    const trimmed = text.trim();
    if (trimmed === '') {
      setInvalid(false);
      if (valueCents != null) await onCommit(null);
      return;
    }
    const cents = parseToCents(trimmed);
    if (cents == null || cents < 0) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setText(formatUnitNumber(cents, unit));
    if (cents !== valueCents) await onCommit(cents);
  }

  return (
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
          setText(valueCents == null ? '' : formatUnitNumber(valueCents, unit));
          setInvalid(false);
          e.currentTarget.blur();
        }
      }}
      inputMode="decimal"
      placeholder="—"
      className={clsx(
        'w-full rounded-md px-2 py-1.5 text-sm tabular-nums transition focus:outline-none focus:ring-2 focus:ring-brand-orange/40',
        align === 'right' ? 'text-right' : 'text-left',
        invalid ? 'ring-1 ring-brand-danger bg-brand-danger/10' : STATUS_RING[status],
        className,
      )}
    />
  );
}
