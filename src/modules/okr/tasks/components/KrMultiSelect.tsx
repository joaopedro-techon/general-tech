import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/client';
import type { KeyResult, Objective } from '@/db/schema';
import { Input } from '@/ui/Input';

export type KrLinkValue = {
  keyResultId: number;
  /** Texto cru do input. Convertido em centavos pelo formulário no submit. */
  savingText: string;
};

type KrMultiSelectProps = {
  value: KrLinkValue[];
  onChange: (next: KrLinkValue[]) => void;
  /** Erros do saving por keyResultId (apenas string inválida). */
  errors?: Record<number, string>;
};

type Group = { obj: Objective; krs: KeyResult[] };

export function KrMultiSelect({ value, onChange, errors }: KrMultiSelectProps) {
  const groups =
    useLiveQuery<Group[]>(async () => {
      const [objectives, krs] = await Promise.all([
        db.objectives.toArray(),
        db.keyResults.toArray(),
      ]);
      const byObj = new Map<number, Group>();
      for (const o of objectives) {
        if (o.id != null) byObj.set(o.id, { obj: o, krs: [] });
      }
      for (const k of krs) {
        const g = byObj.get(k.objectiveId);
        if (g) g.krs.push(k);
      }
      // Mais recente primeiro (por ano), depois por título do objetivo
      return Array.from(byObj.values())
        .filter((g) => g.krs.length > 0)
        .sort(
          (a, b) =>
            b.obj.year - a.obj.year ||
            a.obj.title.localeCompare(b.obj.title, 'pt-BR'),
        )
        .map((g) => ({
          ...g,
          krs: [...g.krs].sort((a, b) =>
            a.title.localeCompare(b.title, 'pt-BR'),
          ),
        }));
    }, []) ?? [];

  const valueByKr = new Map(value.map((v) => [v.keyResultId, v]));

  function toggle(krId: number) {
    if (valueByKr.has(krId)) {
      onChange(value.filter((v) => v.keyResultId !== krId));
    } else {
      onChange([...value, { keyResultId: krId, savingText: '' }]);
    }
  }

  function setSavingText(krId: number, text: string) {
    onChange(
      value.map((v) =>
        v.keyResultId === krId ? { ...v, savingText: text } : v,
      ),
    );
  }

  if (groups.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-brand-navy/15 bg-brand-cream/40 p-4 text-center text-xs text-brand-navy-soft">
        Cadastre objetivos e KRs antes de vincular tarefas.
      </div>
    );
  }

  return (
    <div className="max-h-72 space-y-3 overflow-y-auto rounded-lg border border-brand-navy/10 bg-brand-cream/30 p-3">
      {groups.map((g) => (
        <div key={g.obj.id} className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-navy-soft">
            {g.obj.title} · {g.obj.year}
          </div>
          {g.krs.map((kr) => {
            if (kr.id == null) return null;
            const linked = valueByKr.get(kr.id);
            const checked = linked != null;
            const err = errors?.[kr.id];
            return (
              <div key={kr.id} className="flex items-start gap-2">
                <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-md px-2 py-1 hover:bg-brand-white">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(kr.id!)}
                    className="size-4 accent-brand-orange"
                  />
                  <span className="text-sm text-brand-navy">{kr.title}</span>
                </label>
                {checked && (
                  <div className="w-40 shrink-0">
                    <Input
                      value={linked!.savingText}
                      onChange={(e) => setSavingText(kr.id!, e.target.value)}
                      placeholder="Saving (R$)"
                      invalid={!!err}
                      inputMode="decimal"
                      className="text-right tabular-nums"
                    />
                    {err && (
                      <p className="mt-0.5 text-[10px] text-brand-danger">
                        {err}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
