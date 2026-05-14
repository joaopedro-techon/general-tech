import { useEffect, useState } from 'react';
import { z } from 'zod';
import { Modal } from '@/ui/Modal';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Input } from '@/ui/Input';
import type { Objective } from '@/db/schema';
import { upsertObjective } from '../repo';

const schema = z.object({
  title: z.string().trim().min(3, 'Mínimo 3 caracteres').max(120),
  year: z
    .number({ invalid_type_error: 'Informe um ano válido' })
    .int()
    .min(2000)
    .max(2100),
  owner: z.string().trim().min(1, 'Obrigatório').max(80),
});

type ObjectiveFormModalProps = {
  open: boolean;
  onClose: () => void;
  defaultYear: number;
  editing?: Objective | null;
};

type Errors = Partial<Record<'title' | 'year' | 'owner', string>>;

export function ObjectiveFormModal({
  open,
  onClose,
  defaultYear,
  editing,
}: ObjectiveFormModalProps) {
  const [title, setTitle] = useState('');
  const [year, setYear] = useState<string>(String(defaultYear));
  const [owner, setOwner] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? '');
    setYear(String(editing?.year ?? defaultYear));
    setOwner(editing?.owner ?? '');
    setErrors({});
  }, [open, editing, defaultYear]);

  async function handleSubmit() {
    const parsed = schema.safeParse({
      title,
      year: Number(year),
      owner,
    });
    if (!parsed.success) {
      const fieldErrors: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Errors;
        if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }
    setSubmitting(true);
    try {
      await upsertObjective({
        id: editing?.id,
        title: parsed.data.title,
        year: parsed.data.year,
        owner: parsed.data.owner,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar objetivo' : 'Novo objetivo'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {editing ? 'Salvar' : 'Criar'}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <Field label="Título" required error={errors.title}>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Reduzir custo de infraestrutura"
            invalid={!!errors.title}
            autoFocus
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Ano fiscal" required error={errors.year}>
            <Input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              min={2000}
              max={2100}
              invalid={!!errors.year}
            />
          </Field>
          <Field label="Responsável" required error={errors.owner}>
            <Input
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="Seu nome"
              invalid={!!errors.owner}
            />
          </Field>
        </div>

        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
