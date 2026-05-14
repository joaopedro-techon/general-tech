import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Modal } from '@/ui/Modal';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Input } from '@/ui/Input';
import type { ActualEntry, ActualItem, KeyResult } from '@/db/schema';
import { deleteActual, upsertActual } from '../repo';
import { parseToCents } from '../lib/money';
import { formatUnit, formatUnitNumber, getUnit } from '../lib/units';
import { monthlyTargetFor } from '../lib/status';

const MONTH_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

type ActualDetailsModalProps = {
  open: boolean;
  onClose: () => void;
  kr: KeyResult;
  year: number;
  month: number;
  entry: ActualEntry | null;
};

/**
 * Form-state de um item. `valueText` é o que o usuário está digitando;
 * convertido para centavos apenas no save. `error` guarda mensagens por linha.
 */
type ItemDraft = {
  id: string;
  name: string;
  valueText: string;
  note: string;
};

type ItemErrors = { name?: string; value?: string };

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function blankItem(): ItemDraft {
  return { id: newId(), name: '', valueText: '', note: '' };
}

function toDraft(item: ActualItem, unit: string): ItemDraft {
  return {
    id: item.id,
    name: item.name,
    valueText: formatUnitNumber(item.value, unit),
    note: item.note ?? '',
  };
}

export function ActualDetailsModal({
  open,
  onClose,
  kr,
  year,
  month,
  entry,
}: ActualDetailsModalProps) {
  const [items, setItems] = useState<ItemDraft[]>([blankItem()]);
  const [errors, setErrors] = useState<Record<string, ItemErrors>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (entry?.items && entry.items.length > 0) {
      setItems(entry.items.map((i) => toDraft(i, kr.unit)));
    } else if (entry?.value != null) {
      // Entrada legada (sem itens): inicializa com 1 item com o valor existente.
      setItems([
        {
          id: newId(),
          name: '',
          valueText: formatUnitNumber(entry.value, kr.unit),
          note: entry.note ?? '',
        },
      ]);
    } else {
      setItems([blankItem()]);
    }
    setErrors({});
  }, [open, entry, kr.unit]);

  const unitInfo = getUnit(kr.unit);
  const target = monthlyTargetFor(kr, month);
  const monthLabel = MONTH_FULL[month - 1];

  const total = useMemo(() => {
    return items.reduce((sum, it) => {
      const cents = parseToCents(it.valueText.trim());
      return sum + (cents == null || cents < 0 ? 0 : cents);
    }, 0);
  }, [items]);

  const variance = kr.direction === 'decrease' ? total - target : target - total;

  function updateItem(id: string, patch: Partial<ItemDraft>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
    if (errors[id]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  }

  function addItem() {
    setItems((prev) => [...prev, blankItem()]);
  }

  function removeItem(id: string) {
    setItems((prev) => (prev.length === 1 ? prev : prev.filter((it) => it.id !== id)));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function handleSave() {
    if (kr.id == null) return;

    const nextErrors: Record<string, ItemErrors> = {};
    const validated: ActualItem[] = [];

    for (const it of items) {
      const name = it.name.trim();
      const valueText = it.valueText.trim();
      const itemErr: ItemErrors = {};
      if (!name) itemErr.name = 'Informe o nome';
      const cents = parseToCents(valueText);
      if (cents == null || cents < 0) itemErr.value = 'Valor inválido';
      if (Object.keys(itemErr).length > 0) {
        nextErrors[it.id] = itemErr;
        continue;
      }
      const noteTrim = it.note.trim();
      validated.push({
        id: it.id,
        name,
        value: cents as number,
        ...(noteTrim ? { note: noteTrim } : {}),
      });
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const sum = validated.reduce((s, i) => s + i.value, 0);
    setSubmitting(true);
    try {
      await upsertActual({
        keyResultId: kr.id,
        periodYear: year,
        periodMonth: month,
        value: sum,
        note: undefined, // detalhamento agora é por item
        items: validated,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (entry?.id == null) return;
    if (!window.confirm(`Remover o lançamento de ${monthLabel} ${year}?`)) return;
    setSubmitting(true);
    try {
      await deleteActual(entry.id);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  const unitLegend = unitInfo.prefix?.trim() ?? unitInfo.suffix?.trim() ?? unitInfo.code;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Lançamento — ${monthLabel} ${year}`}
      size="lg"
      footer={
        <>
          {entry?.id != null && (
            <Button
              variant="ghost"
              onClick={handleDelete}
              disabled={submitting}
              className="mr-auto text-brand-danger"
            >
              Excluir lançamento
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={submitting}>
            Salvar
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSave();
        }}
      >
        <div className="rounded-xl bg-brand-cream/50 p-3 text-xs text-brand-navy-soft">
          <p>
            <span className="font-medium text-brand-navy">{kr.title}</span>
          </p>
          <p className="mt-0.5">
            Meta do mês: <span className="text-brand-navy">{formatUnit(target, kr.unit)}</span> ·
            valores em {unitLegend}
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-brand-navy-soft">
              Itens do realizado
            </h4>
            <Button variant="ghost" size="sm" onClick={addItem} disabled={submitting}>
              + Adicionar item
            </Button>
          </div>

          <ul className="space-y-3">
            {items.map((it, idx) => {
              const err = errors[it.id];
              return (
                <li
                  key={it.id}
                  className="rounded-xl border border-brand-navy/10 bg-brand-white p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-brand-navy-soft">
                      Item {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(it.id)}
                      disabled={items.length === 1 || submitting}
                      className="rounded p-1 text-brand-navy-soft transition hover:bg-brand-danger/10 hover:text-brand-danger disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-brand-navy-soft"
                      aria-label="Remover item"
                      title={
                        items.length === 1
                          ? 'O lançamento precisa de ao menos 1 item'
                          : 'Remover item'
                      }
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                        <path
                          d="M6 6l12 12M18 6L6 18"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-[1fr_140px] gap-3">
                    <Field label="Nome" required error={err?.name}>
                      <Input
                        value={it.name}
                        onChange={(e) => updateItem(it.id, { name: e.target.value })}
                        placeholder="Ex.: EC2, RDS, Reserva, ..."
                        invalid={!!err?.name}
                      />
                    </Field>
                    <Field label="Valor" required error={err?.value}>
                      <Input
                        value={it.valueText}
                        onChange={(e) => updateItem(it.id, { valueText: e.target.value })}
                        placeholder={formatUnitNumber(0, kr.unit)}
                        invalid={!!err?.value}
                        inputMode="decimal"
                        className="text-right tabular-nums"
                      />
                    </Field>
                  </div>

                  <div className="mt-2">
                    <Field label="Observação">
                      <Input
                        value={it.note}
                        onChange={(e) => updateItem(it.id, { note: e.target.value })}
                        placeholder="Opcional"
                      />
                    </Field>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-xl bg-brand-navy/5 px-4 py-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs uppercase tracking-wider text-brand-navy-soft">
              Total realizado ({items.length} {items.length === 1 ? 'item' : 'itens'})
            </span>
            <span className="text-xl font-semibold tabular-nums text-brand-navy">
              {formatUnit(total, kr.unit)}
            </span>
          </div>
          <p
            className={clsx(
              'mt-0.5 text-right text-xs tabular-nums',
              variance === 0
                ? 'text-brand-navy-soft'
                : (kr.direction === 'decrease' ? variance > 0 : variance < 0)
                  ? 'text-brand-danger'
                  : 'text-brand-navy-soft',
            )}
          >
            Variação vs. meta ({formatUnit(target, kr.unit)}):{' '}
            {variance === 0
              ? formatUnit(0, kr.unit)
              : `${variance > 0 ? '+' : '−'}${formatUnit(Math.abs(variance), kr.unit)}`}
          </p>
        </div>

        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
