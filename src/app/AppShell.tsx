import { useState } from 'react';
import { Toaster } from 'sonner';
import { Sidebar, type ModuleKey } from '../ui/Sidebar';
import { Header } from '../ui/Header';
import { BackupBanner } from '../ui/BackupBanner';
import { OkrPage } from '../modules/okr/pages/OkrPage';

export function AppShell() {
  const [activeModule, setActiveModule] = useState<ModuleKey>('okr');
  const [year, setYear] = useState<number>(new Date().getFullYear());

  return (
    <div className="flex h-full bg-brand-cream text-brand-navy">
      <Sidebar active={activeModule} onSelect={setActiveModule} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header title="OKR" year={year} onYearChange={setYear} />
        <BackupBanner />
        <main className="flex-1 overflow-auto p-8">
          {activeModule === 'okr' && <OkrPage year={year} />}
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
