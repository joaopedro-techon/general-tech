import clsx from 'clsx';

export type ModuleKey = 'okr' | '1on1' | 'roadmap' | 'riscos';
export type OkrSubmodule = 'overview' | 'tasks';

type LeafModule = {
  kind: 'flat';
  key: Exclude<ModuleKey, 'okr'>;
  label: string;
  enabled: boolean;
  hint?: string;
};

type GroupModule = {
  kind: 'group';
  key: 'okr';
  label: string;
  enabled: true;
  children: { key: OkrSubmodule; label: string }[];
};

const MODULES: (LeafModule | GroupModule)[] = [
  {
    kind: 'group',
    key: 'okr',
    label: 'OKR',
    enabled: true,
    children: [
      { key: 'overview', label: 'Visão geral' },
      { key: 'tasks', label: 'Tarefas' },
    ],
  },
  { kind: 'flat', key: '1on1', label: '1:1', enabled: false, hint: 'em breve' },
  { kind: 'flat', key: 'roadmap', label: 'Roadmap', enabled: false, hint: 'em breve' },
  { kind: 'flat', key: 'riscos', label: 'Riscos', enabled: false, hint: 'em breve' },
];

type SidebarProps = {
  activeModule: ModuleKey;
  activeOkrSubmodule: OkrSubmodule;
  onSelectModule: (key: ModuleKey) => void;
  onSelectOkrSubmodule: (key: OkrSubmodule) => void;
};

export function Sidebar({
  activeModule,
  activeOkrSubmodule,
  onSelectModule,
  onSelectOkrSubmodule,
}: SidebarProps) {
  return (
    <aside className="flex w-60 shrink-0 flex-col bg-brand-navy text-brand-white">
      <div className="flex h-16 items-center px-6">
        <span className="inline-block size-2.5 rounded-full bg-brand-orange" />
        <span className="ml-3 text-lg font-semibold tracking-wide">Gerência</span>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
        {MODULES.map((m) => {
          if (m.kind === 'group') {
            return (
              <div key={m.key} className="flex flex-col gap-0.5">
                <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-white/50">
                  {m.label}
                </div>
                {m.children.map((c) => {
                  const isActive =
                    activeModule === m.key && activeOkrSubmodule === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => {
                        onSelectModule(m.key);
                        onSelectOkrSubmodule(c.key);
                      }}
                      className={clsx(
                        'mx-1 flex items-center rounded-lg px-3 py-2 text-left text-sm transition',
                        isActive
                          ? 'bg-brand-orange text-brand-navy font-medium'
                          : 'text-brand-white/90 hover:bg-white/5',
                      )}
                    >
                      <span>{c.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          }

          const isActive = m.key === activeModule;
          return (
            <button
              key={m.key}
              type="button"
              disabled={!m.enabled}
              onClick={() => m.enabled && onSelectModule(m.key)}
              className={clsx(
                'flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition',
                m.enabled && isActive && 'bg-brand-orange text-brand-navy font-medium',
                m.enabled && !isActive && 'text-brand-white/90 hover:bg-white/5',
                !m.enabled && 'cursor-not-allowed text-brand-white/40',
              )}
            >
              <span>{m.label}</span>
              {m.hint && (
                <span className="text-[10px] uppercase tracking-wider text-brand-white/40">
                  {m.hint}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-6 py-4 text-xs text-brand-white/40">v0.1.0</div>
    </aside>
  );
}
