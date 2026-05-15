import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/ui/Button';
import type { Task } from '@/db/schema';
import { useTaskRows } from '../hooks/useTaskRows';
import {
  EMPTY_FILTERS,
  TaskFiltersBar,
  type TaskFilters,
} from '../components/TaskFiltersBar';
import { TasksTable } from '../components/TasksTable';
import { TaskFormModal } from '../components/TaskFormModal';

type TasksPageProps = {
  /** Filtro de KR pré-aplicado (vindo de navegação a partir do detalhe do KR). */
  initialKrFilter?: number | null;
  /** Chamado uma vez após o filtro ser aplicado, para o pai limpar o estado pendente. */
  onFilterConsumed?: () => void;
};

export function TasksPage({ initialKrFilter, onFilterConsumed }: TasksPageProps) {
  const rows = useTaskRows();
  const [filters, setFilters] = useState<TaskFilters>(EMPTY_FILTERS);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  useEffect(() => {
    if (initialKrFilter != null) {
      setFilters((f) => ({ ...f, krId: initialKrFilter }));
      onFilterConsumed?.();
    }
  }, [initialKrFilter, onFilterConsumed]);

  const availableOwners = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) if (r.task.owner) set.add(r.task.owner);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [rows]);

  const availableKrs = useMemo(() => {
    const seen = new Map<number, string>();
    for (const r of rows) {
      for (const l of r.links) {
        if (l.kr.id != null && !seen.has(l.kr.id)) {
          seen.set(l.kr.id, `${l.objective.title} · ${l.kr.title}`);
        }
      }
    }
    return Array.from(seen.entries())
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (filters.statuses.length > 0 && !filters.statuses.includes(r.status))
        return false;
      if (filters.owner != null && r.task.owner !== filters.owner) return false;
      if (filters.krId != null && !r.links.some((l) => l.kr.id === filters.krId))
        return false;
      return true;
    });
  }, [rows, filters]);

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(taskId: number) {
    const row = rows.find((r) => r.task.id === taskId);
    if (!row) return;
    setEditing(row.task);
    setModalOpen(true);
  }

  // Atalho global "N": nova tarefa (apenas quando o modal está fechado).
  useEffect(() => {
    if (modalOpen) return;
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
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openNew();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-brand-navy">Tarefas</h2>
          <p className="text-sm text-brand-navy-soft">
            {rows.length === 0
              ? 'Crie tarefas para destrinchar como bater as metas dos KRs.'
              : `${rows.length} no total · ${filtered.length} exibida${filtered.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <Button onClick={openNew}>+ Nova tarefa</Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState onCreate={openNew} />
      ) : (
        <>
          <TaskFiltersBar
            filters={filters}
            onChange={setFilters}
            availableOwners={availableOwners}
            availableKrs={availableKrs}
          />
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-brand-navy/15 bg-brand-white p-8 text-center text-sm text-brand-navy-soft">
              Nenhuma tarefa corresponde aos filtros.
            </div>
          ) : (
            <TasksTable rows={filtered} onRowClick={openEdit} />
          )}
        </>
      )}

      <TaskFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
      />
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-brand-navy/15 bg-brand-white p-12 text-center">
      <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-brand-orange/15 text-2xl text-brand-orange">
        ✓
      </div>
      <h3 className="text-lg font-semibold text-brand-navy">
        Nenhuma tarefa ainda
      </h3>
      <p className="mt-2 text-sm text-brand-navy-soft">
        As tarefas ajudam a quebrar cada KR em ações concretas com responsável,
        prazo e saving esperado.
      </p>
      <div className="mt-6">
        <Button onClick={onCreate}>+ Criar primeira tarefa</Button>
      </div>
    </div>
  );
}
