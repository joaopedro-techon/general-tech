import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Button } from '@/ui/Button';
import type { KeyResult, Objective } from '@/db/schema';
import { useYearOverview } from '../hooks/useYearOverview';
import { ObjectiveCard } from '../components/ObjectiveCard';
import { ObjectiveFormModal } from '../components/ObjectiveFormModal';
import { FinopsConsolidated } from '../components/FinopsConsolidated';
import { KrCard } from '../components/KrCard';
import { KeyResultPage } from './KeyResultPage';

type OkrPageProps = {
  year: number;
  onNavigateToTasks: (krId: number) => void;
};

type View = 'overview' | 'manage';

export function OkrPage({ year, onNavigateToTasks }: OkrPageProps) {
  const { objectives, krs, objectivesById, actualsByKr } = useYearOverview(year);
  const [view, setView] = useState<View>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Objective | null>(null);
  const [selectedKrId, setSelectedKrId] = useState<number | null>(null);

  // Mudou de ano: limpa qualquer KR aberto.
  useEffect(() => {
    setSelectedKrId(null);
  }, [year]);

  // Atalho global "N": abrir novo objetivo (apenas na tela de lista, não no detalhe).
  useEffect(() => {
    if (selectedKrId != null) return;
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (
        t instanceof HTMLInputElement ||
        t instanceof HTMLTextAreaElement ||
        t instanceof HTMLSelectElement ||
        (t instanceof HTMLElement && t.isContentEditable)
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'n' && !modalOpen) {
        e.preventDefault();
        setEditing(null);
        setModalOpen(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedKrId, modalOpen]);

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(obj: Objective) {
    setEditing(obj);
    setModalOpen(true);
  }

  function openKr(kr: KeyResult) {
    if (kr.id != null) setSelectedKrId(kr.id);
  }

  if (selectedKrId != null) {
    return (
      <KeyResultPage
        keyResultId={selectedKrId}
        year={year}
        onBack={() => setSelectedKrId(null)}
        onNavigateToTasks={onNavigateToTasks}
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-brand-navy">OKR · {year}</h2>
          <p className="text-sm text-brand-navy-soft">
            {objectives.length === 0
              ? 'Comece criando o primeiro objetivo do ano.'
              : `${objectives.length} objetivo${objectives.length === 1 ? '' : 's'} · ${krs.length} KR${krs.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <Button onClick={openNew}>+ Novo objetivo</Button>
      </div>

      {objectives.length > 0 && (
        <Tabs value={view} onChange={setView} />
      )}

      {objectives.length === 0 ? (
        <EmptyState onCreate={openNew} />
      ) : view === 'overview' ? (
        <OverviewView
          krs={krs}
          objectivesById={objectivesById}
          actualsByKr={actualsByKr}
          year={year}
          onOpenKr={openKr}
        />
      ) : (
        <ManageView objectives={objectives} onEdit={openEdit} onOpenKr={openKr} />
      )}

      <ObjectiveFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultYear={year}
        editing={editing}
      />
    </div>
  );
}

function Tabs({ value, onChange }: { value: View; onChange: (v: View) => void }) {
  const items: { key: View; label: string }[] = [
    { key: 'overview', label: 'Visão geral' },
    { key: 'manage', label: 'Objetivos' },
  ];
  return (
    <div className="flex gap-1 rounded-lg bg-brand-white p-1 ring-1 ring-brand-navy/10 w-fit">
      {items.map((it) => (
        <button
          key={it.key}
          type="button"
          onClick={() => onChange(it.key)}
          className={clsx(
            'rounded-md px-4 py-1.5 text-sm font-medium transition',
            value === it.key
              ? 'bg-brand-orange text-brand-navy shadow-sm'
              : 'text-brand-navy-soft hover:text-brand-navy',
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function OverviewView({
  krs,
  objectivesById,
  actualsByKr,
  year,
  onOpenKr,
}: {
  krs: KeyResult[];
  objectivesById: Record<number, Objective>;
  actualsByKr: Record<number, import('@/db/schema').ActualEntry[]>;
  year: number;
  onOpenKr: (kr: KeyResult) => void;
}) {
  if (krs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-brand-navy/15 bg-brand-white p-12 text-center">
        <p className="text-sm text-brand-navy-soft">
          Há objetivos cadastrados, mas ainda nenhum KR. Vá em <strong>Objetivos</strong> para adicionar.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <FinopsConsolidated krs={krs} actualsByKr={actualsByKr} year={year} />

      <div>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-brand-navy-soft">
          KRs do ano
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          {krs.map((kr) => (
            <KrCard
              key={kr.id}
              kr={kr}
              objective={objectivesById[kr.objectiveId]}
              year={year}
              onOpen={() => onOpenKr(kr)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ManageView({
  objectives,
  onEdit,
  onOpenKr,
}: {
  objectives: Objective[];
  onEdit: (o: Objective) => void;
  onOpenKr: (kr: KeyResult) => void;
}) {
  return (
    <div className="space-y-4">
      {objectives.map((obj) => (
        <ObjectiveCard
          key={obj.id}
          objective={obj}
          onEdit={() => onEdit(obj)}
          onOpenKr={onOpenKr}
        />
      ))}
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-brand-navy/15 bg-brand-white p-12 text-center">
      <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-brand-orange/15 text-2xl text-brand-orange">
        ◎
      </div>
      <h3 className="text-lg font-semibold text-brand-navy">Sem objetivos por aqui</h3>
      <p className="mt-2 text-sm text-brand-navy-soft">
        Crie um objetivo para começar a acompanhar seus KRs (ex.: FinOps AWS, FinOps Mainframe).
      </p>
      <div className="mt-6">
        <Button onClick={onCreate}>+ Criar primeiro objetivo</Button>
      </div>
    </div>
  );
}
