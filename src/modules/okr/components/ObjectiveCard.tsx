import { useState } from 'react';
import { Button } from '@/ui/Button';
import type { KeyResult, Objective } from '@/db/schema';
import { useKeyResults } from '../hooks/useKeyResults';
import { deleteKeyResult, deleteObjective } from '../repo';
import { KeyResultFormModal } from './KeyResultFormModal';
import { KeyResultRow } from './KeyResultRow';

type ObjectiveCardProps = {
  objective: Objective;
  onEdit: () => void;
  onOpenKr: (kr: KeyResult) => void;
};

export function ObjectiveCard({ objective, onEdit, onOpenKr }: ObjectiveCardProps) {
  const krs = useKeyResults(objective.id ?? null);
  const [krModalOpen, setKrModalOpen] = useState(false);
  const [editingKr, setEditingKr] = useState<KeyResult | null>(null);

  async function handleDeleteObjective() {
    const count = krs.length;
    const message =
      count > 0
        ? `Excluir o objetivo "${objective.title}"?\nIsso também apaga ${count} KR(s) e todos os lançamentos relacionados.`
        : `Excluir o objetivo "${objective.title}"?`;
    if (!window.confirm(message)) return;
    if (objective.id != null) await deleteObjective(objective.id);
  }

  async function handleDeleteKr(kr: KeyResult) {
    if (!window.confirm(`Excluir o KR "${kr.title}" e todos os seus lançamentos?`)) return;
    if (kr.id != null) await deleteKeyResult(kr.id);
  }

  function openNewKr() {
    setEditingKr(null);
    setKrModalOpen(true);
  }

  function openEditKr(kr: KeyResult) {
    setEditingKr(kr);
    setKrModalOpen(true);
  }

  return (
    <article className="rounded-2xl bg-brand-white p-6 shadow-sm ring-1 ring-brand-navy/5">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold text-brand-navy">{objective.title}</h3>
          <p className="mt-1 text-sm text-brand-navy-soft">
            {objective.owner} · {krs.length} KR{krs.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={onEdit}>
            Editar
          </Button>
          <Button variant="ghost" size="sm" onClick={handleDeleteObjective}>
            Excluir
          </Button>
        </div>
      </header>

      <div className="mt-4 space-y-2">
        {krs.length === 0 ? (
          <p className="rounded-lg border border-dashed border-brand-navy/15 bg-brand-cream/40 px-4 py-6 text-center text-sm text-brand-navy-soft">
            Nenhum KR cadastrado ainda.
          </p>
        ) : (
          krs.map((kr) => (
            <KeyResultRow
              key={kr.id}
              kr={kr}
              onOpen={() => onOpenKr(kr)}
              onEdit={() => openEditKr(kr)}
              onDelete={() => handleDeleteKr(kr)}
            />
          ))
        )}
      </div>

      <div className="mt-4 flex justify-end">
        <Button variant="secondary" size="sm" onClick={openNewKr}>
          + Novo KR
        </Button>
      </div>

      {objective.id != null && (
        <KeyResultFormModal
          open={krModalOpen}
          onClose={() => setKrModalOpen(false)}
          objectiveId={objective.id}
          objectiveYear={objective.year}
          editing={editingKr}
        />
      )}
    </article>
  );
}
