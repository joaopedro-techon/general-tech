import { useLiveQuery } from 'dexie-react-hooks';
import { Button } from '@/ui/Button';
import { getKeyResult, getObjective } from '../repo';
import { MonthlyGrid } from '../components/MonthlyGrid';
import { ForecastSummary } from '../components/ForecastSummary';
import { ForecastChart } from '../components/ForecastChart';
import { LinkedTasksSection } from '../tasks/components/LinkedTasksSection';

const TYPE_LABEL = {
  finops_aws: 'FinOps · AWS',
  finops_mainframe: 'FinOps · Mainframe',
  custom: 'Custom',
} as const;

const DIRECTION_LABEL = {
  decrease: 'Reduzir',
  increase: 'Aumentar',
} as const;

type KeyResultPageProps = {
  keyResultId: number;
  year: number;
  onBack: () => void;
  onNavigateToTasks: (krId: number) => void;
};

export function KeyResultPage({
  keyResultId,
  year,
  onBack,
  onNavigateToTasks,
}: KeyResultPageProps) {
  const kr = useLiveQuery(() => getKeyResult(keyResultId), [keyResultId]);
  const objective = useLiveQuery(
    () => (kr?.objectiveId == null ? undefined : getObjective(kr.objectiveId)),
    [kr?.objectiveId],
  );

  if (kr === undefined) {
    return <p className="text-brand-navy-soft">Carregando…</p>;
  }
  if (kr === null) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Button variant="secondary" onClick={onBack}>
          ← Voltar
        </Button>
        <p className="rounded-xl bg-brand-white p-6 text-brand-navy-soft shadow-sm">
          KR não encontrado. Pode ter sido excluído.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="secondary" size="sm" onClick={onBack}>
          ← Voltar
        </Button>
        <p className="text-xs uppercase tracking-wider text-brand-navy-soft">
          {objective?.title ?? 'Objetivo'}
        </p>
      </div>

      <header className="rounded-2xl bg-brand-white p-6 shadow-sm ring-1 ring-brand-navy/5">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-brand-orange-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-navy">
            {TYPE_LABEL[kr.krType]}
          </span>
          <span className="text-xs text-brand-navy-soft">
            Direção: {DIRECTION_LABEL[kr.direction]}
          </span>
        </div>
        <h2 className="mt-2 text-2xl font-semibold text-brand-navy">{kr.title}</h2>

        <div className="mt-6">
          <ForecastSummary kr={kr} year={year} />
        </div>
      </header>

      <ForecastChart kr={kr} year={year} />

      <MonthlyGrid kr={kr} year={year} />

      <LinkedTasksSection
        keyResultId={keyResultId}
        onNavigateToTasks={onNavigateToTasks}
      />
    </div>
  );
}
