import { useCallback, useState } from 'react';
import { Toaster } from 'sonner';
import { Sidebar, type ModuleKey, type OkrSubmodule } from '../ui/Sidebar';
import { Header } from '../ui/Header';
import { BackupBanner } from '../ui/BackupBanner';
import { OkrPage } from '../modules/okr/pages/OkrPage';
import { TasksPage } from '../modules/okr/tasks/pages/TasksPage';

export function AppShell() {
  const [activeModule, setActiveModule] = useState<ModuleKey>('okr');
  const [activeOkrSubmodule, setActiveOkrSubmodule] =
    useState<OkrSubmodule>('overview');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  /** Filtro de KR a ser aplicado uma vez ao entrar em Tarefas via "Ver todas" do KR. */
  const [pendingKrFilter, setPendingKrFilter] = useState<number | null>(null);

  const navigateToTasksByKr = useCallback((krId: number) => {
    setPendingKrFilter(krId);
    setActiveModule('okr');
    setActiveOkrSubmodule('tasks');
  }, []);

  const consumePendingKrFilter = useCallback(() => {
    setPendingKrFilter(null);
  }, []);

  const title =
    activeModule === 'okr' && activeOkrSubmodule === 'tasks' ? 'OKR · Tarefas' : 'OKR';

  return (
    <div className="flex h-full bg-brand-cream text-brand-navy">
      <Sidebar
        activeModule={activeModule}
        activeOkrSubmodule={activeOkrSubmodule}
        onSelectModule={setActiveModule}
        onSelectOkrSubmodule={setActiveOkrSubmodule}
      />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header title={title} year={year} onYearChange={setYear} />
        <BackupBanner />
        <main className="flex-1 overflow-auto p-8">
          {activeModule === 'okr' && activeOkrSubmodule === 'overview' && (
            <OkrPage year={year} onNavigateToTasks={navigateToTasksByKr} />
          )}
          {activeModule === 'okr' && activeOkrSubmodule === 'tasks' && (
            <TasksPage
              initialKrFilter={pendingKrFilter}
              onFilterConsumed={consumePendingKrFilter}
            />
          )}
        </main>
      </div>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            border: '1px solid rgba(0,48,73,0.1)',
            borderRadius: 12,
            color: '#003049',
          },
        }}
      />
    </div>
  );
}
