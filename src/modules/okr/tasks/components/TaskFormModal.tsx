import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { toast } from 'sonner';
import { z } from 'zod';
import { Modal } from '@/ui/Modal';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Input } from '@/ui/Input';
import type { Task } from '@/db/schema';
import { formatNumberBR, parseToCents } from '../../lib/money';
import { deleteTask, listTaskKrs, upsertTask } from '../repo';
import { todayIso } from '../lib/taskStatus';
import { CancelTaskModal } from './CancelTaskModal';
import { KrMultiSelect, type KrLinkValue } from './KrMultiSelect';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function emptyToUndefined(v: string | undefined): string | undefined {
  if (v == null) return undefined;
  const t = v.trim();
  return t === '' ? undefined : t;
}

const formSchema = z
  .object({
    name: z.string().trim().min(1, 'Obrigatório').max(140),
    description: z
      .string()
      .trim()
      .max(500)
      .transform((v) => (v === '' ? undefined : v))
      .optional(),
    startDate: z
      .string()
      .optional()
      .transform(emptyToUndefined)
      .refine((v) => v == null || DATE_RE.test(v), 'Data inválida'),
    dueDate: z
      .string()
      .optional()
      .transform(emptyToUndefined)
      .refine((v) => v == null || DATE_RE.test(v), 'Data inválida'),
    completedAt: z
      .string()
      .optional()
      .transform(emptyToUndefined)
      .refine((v) => v == null || DATE_RE.test(v), 'Data inválida'),
    owner: z.string().trim().min(1, 'Obrigatório').max(80),
  })
  .refine(
    (d) => !d.startDate || !d.dueDate || d.startDate <= d.dueDate,
    { message: 'Início depois do previsto', path: ['dueDate'] },
  );

type Errors = Partial<
  Record<
    'name' | 'description' | 'startDate' | 'dueDate' | 'completedAt' | 'owner',
    string
  >
>;

type TaskFormModalProps = {
  open: boolean;
  onClose: () => void;
  editing?: Task | null;
  /** KRs pré-selecionados ao abrir em modo "nova tarefa". Ignorado quando há `editing`. */
  defaultKrIds?: number[];
};

export function TaskFormModal({
  open,
  onClose,
  editing,
  defaultKrIds,
}: TaskFormModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [completedAt, setCompletedAt] = useState('');
  const [owner, setOwner] = useState('');
  const [krLinks, setKrLinks] = useState<KrLinkValue[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [krErrors, setKrErrors] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setDescription(editing?.description ?? '');
    setStartDate(editing?.startDate ?? '');
    setDueDate(editing?.dueDate ?? '');
    setCompletedAt(editing?.completedAt ?? '');
    setOwner(editing?.owner ?? '');
    setErrors({});
    setKrErrors({});
    setCancelModalOpen(false);
    setSubmitting(false);

    if (editing?.id != null) {
      const taskId = editing.id;
      listTaskKrs(taskId).then((links) => {
        setKrLinks(
          links.map((l) => ({
            keyResultId: l.keyResultId,
            savingText:
              l.expectedSaving != null ? formatNumberBR(l.expectedSaving) : '',
          })),
        );
      });
    } else {
      setKrLinks(
        (defaultKrIds ?? []).map((keyResultId) => ({
          keyResultId,
          savingText: '',
        })),
      );
    }
  }, [open, editing, defaultKrIds]);

  async function handleSubmit() {
    const parsed = formSchema.safeParse({
      name,
      description,
      startDate,
      dueDate,
      completedAt,
      owner,
    });

    const fieldErrors: Errors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Errors;
        if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
    }

    const savingErrors: Record<number, string> = {};
    const finalLinks: { keyResultId: number; expectedSaving?: number }[] = [];
    for (const l of krLinks) {
      const trimmed = l.savingText.trim();
      if (trimmed === '') {
        finalLinks.push({ keyResultId: l.keyResultId });
        continue;
      }
      const cents = parseToCents(trimmed);
      if (cents == null || cents < 0) {
        savingErrors[l.keyResultId] = 'Valor inválido';
        continue;
      }
      finalLinks.push({ keyResultId: l.keyResultId, expectedSaving: cents });
    }

    if (
      Object.keys(fieldErrors).length > 0 ||
      Object.keys(savingErrors).length > 0 ||
      !parsed.success
    ) {
      setErrors(fieldErrors);
      setKrErrors(savingErrors);
      return;
    }

    setSubmitting(true);
    try {
      await upsertTask({
        id: editing?.id,
        name: parsed.data.name,
        description: parsed.data.description,
        startDate: parsed.data.startDate,
        dueDate: parsed.data.dueDate,
        completedAt: parsed.data.completedAt,
        owner: parsed.data.owner,
        cancelledAt: editing?.cancelledAt,
        cancelReason: editing?.cancelReason,
        krLinks: finalLinks,
      });
      toast.success(editing ? 'Tarefa atualizada' : 'Tarefa criada');
      onClose();
    } catch (err) {
      toast.error('Falha ao salvar', {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelTask(reason: string) {
    if (editing?.id == null) return;
    try {
      await upsertTask({
        id: editing.id,
        name: editing.name,
        description: editing.description,
        startDate: editing.startDate,
        dueDate: editing.dueDate,
        completedAt: editing.completedAt,
        owner: editing.owner,
        cancelledAt: todayIso(),
        cancelReason: reason,
      });
      toast.success('Tarefa cancelada');
      setCancelModalOpen(false);
      onClose();
    } catch (err) {
      toast.error('Falha ao cancelar', {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async function handleReopen() {
    if (editing?.id == null) return;
    setSubmitting(true);
    try {
      await upsertTask({
        id: editing.id,
        name: editing.name,
        description: editing.description,
        startDate: editing.startDate,
        dueDate: editing.dueDate,
        completedAt: undefined,
        owner: editing.owner,
        cancelledAt: undefined,
        cancelReason: undefined,
      });
      toast.success('Tarefa reaberta');
      onClose();
    } catch (err) {
      toast.error('Falha ao reabrir', {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (editing?.id == null) return;
    if (
      !window.confirm(
        `Excluir definitivamente a tarefa "${editing.name}"? Esta ação não pode ser desfeita.`,
      )
    ) {
      return;
    }
    setSubmitting(true);
    try {
      await deleteTask(editing.id);
      toast.success('Tarefa excluída');
      onClose();
    } catch (err) {
      toast.error('Falha ao excluir', {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSubmitting(false);
    }
  }

  const isCancelled = editing?.cancelledAt != null;
  const isDone = editing?.completedAt != null && !isCancelled;

  return (
    <>
      <Modal
        open={open && !cancelModalOpen}
        onClose={onClose}
        title={editing ? 'Editar tarefa' : 'Nova tarefa'}
        size="lg"
        footer={
          <div className="flex flex-1 items-center gap-2">
            {editing && (
              <>
                <Button
                  variant="ghost"
                  onClick={handleDelete}
                  disabled={submitting}
                  className="text-brand-danger hover:bg-brand-danger/5"
                >
                  Excluir
                </Button>
                {isCancelled || isDone ? (
                  <Button
                    variant="ghost"
                    onClick={handleReopen}
                    disabled={submitting}
                  >
                    Reabrir tarefa
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    onClick={() => setCancelModalOpen(true)}
                    disabled={submitting}
                  >
                    Marcar como cancelada
                  </Button>
                )}
              </>
            )}
            <div className="ml-auto flex gap-2">
              <Button variant="secondary" onClick={onClose} disabled={submitting}>
                Fechar
              </Button>
              <Button onClick={handleSubmit} disabled={submitting}>
                {editing ? 'Salvar' : 'Criar'}
              </Button>
            </div>
          </div>
        }
      >
        {isCancelled && editing && (
          <div className="mb-4 rounded-lg bg-brand-danger/5 px-4 py-3 ring-1 ring-brand-danger/20">
            <div className="text-xs font-semibold uppercase tracking-wider text-brand-danger">
              Cancelada em {formatDateBR(editing.cancelledAt)}
            </div>
            {editing.cancelReason && (
              <p className="mt-1 text-sm text-brand-navy-soft">
                Motivo: {editing.cancelReason}
              </p>
            )}
          </div>
        )}

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <Field label="Nome" required error={errors.name}>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Reservar instâncias EC2"
              invalid={!!errors.name}
              autoFocus
            />
          </Field>

          <Field label="Descrição" error={errors.description}>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalhes da tarefa (opcional)"
              rows={3}
              className={clsx(
                'block w-full rounded-lg border bg-brand-white px-3 py-2 text-sm text-brand-navy placeholder:text-brand-navy-soft/60 focus:outline-none focus:ring-2',
                errors.description
                  ? 'border-brand-danger focus:border-brand-danger focus:ring-brand-danger/20'
                  : 'border-brand-navy/15 focus:border-brand-orange focus:ring-brand-orange/30',
              )}
            />
          </Field>

          <div className="grid grid-cols-3 gap-4">
            <Field label="Início" error={errors.startDate}>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                invalid={!!errors.startDate}
              />
            </Field>
            <Field label="Previsto" error={errors.dueDate}>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                invalid={!!errors.dueDate}
              />
            </Field>
            <Field
              label="Conclusão"
              error={errors.completedAt}
              hint="Preencher = concluída"
            >
              <Input
                type="date"
                value={completedAt}
                onChange={(e) => setCompletedAt(e.target.value)}
                invalid={!!errors.completedAt}
              />
            </Field>
          </div>

          <Field label="Responsável" required error={errors.owner}>
            <Input
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="Seu nome ou de outra pessoa"
              invalid={!!errors.owner}
            />
          </Field>

          <Field
            label="KRs vinculados"
            hint="Saving esperado é por KR, em R$ (mesma unidade do KR). Pode salvar sem vincular nenhum."
          >
            <KrMultiSelect
              value={krLinks}
              onChange={setKrLinks}
              errors={krErrors}
            />
          </Field>

          <button type="submit" hidden />
        </form>
      </Modal>

      {editing && (
        <CancelTaskModal
          open={cancelModalOpen}
          taskName={editing.name}
          onClose={() => setCancelModalOpen(false)}
          onConfirm={handleCancelTask}
        />
      )}
    </>
  );
}

function formatDateBR(iso?: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}
