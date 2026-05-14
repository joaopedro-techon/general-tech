import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import type { CellStatus } from '../lib/status';
import { formatNumberBR, parseToCents } from '../lib/money';

type MonthCellInputProps = {
  valueCents: number | null;
  status: CellStatus;
  onCommit: (cents: number | null) => Promise<void>;
};

const STATUS_RING: Record<CellStatus, string> = {
  on_target: 'ring-1 ring-brand-navy/30 bg-brand-navy/5',
  attention: 'ring-1 ring-brand-orange/60 bg-brand-orange/15',
  risk: 'ring-1 ring-brand-danger/60 bg-brand-danger/10',
  neutral: 'ring-1 ring-brand-navy/10 bg-brand-white',
};

export function MonthCellInput({ valueCents, status, onCommit }: MonthCellInputProps) {
  const [text, setText] = useState(valueCents == null ? '' : formatNumberBR(valueCents));
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const focused = useRef(false);

  // Sincroniza com mudanças externas (ex.: outra aba, reseed) quando o usuário não está editando.
  useEffect(() => {
    if (focused.current) return;
    setText(valueCents == null ? '' : formatNumberBR(valueCents));
    setInvalid(false);
  }, [valueCents]);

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
    setText(formatNumberBR(cents));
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
          setText(valueCents == null ? '' : formatNumberBR(valueCents));
          setInvalid(false);
          e.currentTarget.blur();
        }
      }}
      inputMode="decimal"
      placeholder="—"
      className={clsx(
        'w-full rounded-md px-2 py-1.5 text-right text-sm tabular-nums transition focus:outline-none focus:ring-2 focus:ring-brand-orange/40',
        invalid ? 'ring-1 ring-brand-danger bg-brand-danger/10' : STATUS_RING[status],
      )}
    />
  );
}
