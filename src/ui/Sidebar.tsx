import clsx from 'clsx';

export type ModuleKey = 'okr' | '1on1' | 'roadmap' | 'riscos';

type ModuleItem = {
  key: ModuleKey;
  label: string;
  enabled: boolean;
  hint?: string;
};

const MODULES: ModuleItem[] = [
  { key: 'okr', label: 'OKR', enabled: true },
  { key: '1on1', label: '1:1', enabled: false, hint: 'em breve' },
  { key: 'roadmap', label: 'Roadmap', enabled: false, hint: 'em breve' },
  { key: 'riscos', label: 'Riscos', enabled: false, hint: 'em breve' },
];

type SidebarProps = {
  active: ModuleKey;
  onSelect: (key: ModuleKey) => void;
};

export function Sidebar({ active, onSelect }: SidebarProps) {
  return (
    <aside className="flex w-60 shrink-0 flex-col bg-brand-navy text-brand-white">
      <div className="flex h-16 items-center px-6">
        <span className="inline-block size-2.5 rounded-full bg-brand-orange" />
        <span className="ml-3 text-lg font-semibold tracking-wide">Gerência</span>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
        {MODULES.map((m) => {
          const isActive = m.key === active;
          return (
            <button
              key={m.key}
              type="button"
              disabled={!m.enabled}
              onClick={() => m.enabled && onSelect(m.key)}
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
