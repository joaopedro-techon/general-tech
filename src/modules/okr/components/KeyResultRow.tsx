import { Button } from '@/ui/Button';
import type { KeyResult } from '@/db/schema';
import { formatUnit } from '../lib/units';

const TYPE_LABEL: Record<KeyResult['krType'], string> = {
  finops_aws: 'AWS',
  finops_mainframe: 'Mainframe',
  custom: 'Custom',
};

type KeyResultRowProps = {
  kr: KeyResult;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export function KeyResultRow({ kr, onOpen, onEdit, onDelete }: KeyResultRowProps) {
  const fmt = (v: number) => formatUnit(v, kr.unit);

  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-brand-navy/10 bg-brand-white px-4 py-3 transition hover:border-brand-orange/30 hover:bg-brand-cream/30">
      <button
        type="button"
        onClick={onOpen}
        className="flex flex-1 items-center gap-4 text-left"
      >
        <span className="rounded-md bg-brand-orange-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-navy">
          {TYPE_LABEL[kr.krType]}
        </span>
        <div className="flex-1">
          <p className="font-medium text-brand-navy">{kr.title}</p>
          <p className="mt-0.5 text-xs text-brand-navy-soft">
            Baseline {kr.baselineYear}: {fmt(kr.baselineValue)} · Meta {fmt(kr.targetValue)} · FYF{' '}
            {fmt(kr.fyfValue)}
            {kr.budgetValue != null && <> · Orçado {fmt(kr.budgetValue)}</>}
          </p>
        </div>
      </button>
      <div className="flex gap-1">
        <Button variant="ghost" size="sm" onClick={onEdit}>
          Editar
        </Button>
        <Button variant="ghost" size="sm" onClick={onDelete}>
          Excluir
        </Button>
      </div>
    </div>
  );
}
