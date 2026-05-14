import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { Modal } from '@/ui/Modal';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Input } from '@/ui/Input';
import { Select } from '@/ui/Select';
import type { Direction, KeyResult, KrType } from '@/db/schema';
import { upsertKeyResult } from '../repo';
import { formatNumberBR, parseToCents } from '../lib/money';

const KR_TYPES: { value: KrType; label: string; isFinops: boolean }[] = [
  { value: 'finops_aws', label: 'FinOps · AWS', isFinops: true },
  { value: 'finops_mainframe', label: 'FinOps · Mainframe', isFinops: true },
  { value: 'custom', label: 'Outro', isFinops: false },
];

const cents = z
  .string()
  .transform((v, ctx) => {
    const parsed = parseToCents(v);
    if (parsed == null || parsed < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Valor inválido' });
      return z.NEVER;
    }
    return parsed;
  });

const schema = z.object({
  title: z.string().trim().min(3, 'Mínimo 3 caracteres').max(140),
  krType: z.enum(['finops_aws', 'finops_mainframe', 'custom']),
  unit: z.string().trim().min(1, 'Obrigatório').max(20),
  direction: z.enum(['decrease', 'increase']),
  baselineValue: cents,
  baselineYear: z
    .number({ invalid_type_error: 'Ano inválido' })
    .int()
    .min(2000)
    .max(2100),
  targetValue: cents,
  fyfValue: cents,
});

type KeyResultFormModalProps = {
  open: boolean;
  onClose: () => void;
  objectiveId: number;
  objectiveYear: number;
  editing?: KeyResult | null;
};

type Errors = Partial<
  Record<
    | 'title'
    | 'krType'
    | 'unit'
    | 'direction'
    | 'baselineValue'
    | 'baselineYear'
    | 'targetValue'
    | 'fyfValue',
    string
  >
>;

export function KeyResultFormModal({
  open,
  onClose,
  objectiveId,
  objectiveYear,
  editing,
}: KeyResultFormModalProps) {
  const [title, setTitle] = useState('');
  const [krType, setKrType] = useState<KrType>('finops_aws');
  const [unit, setUnit] = useState('BRL');
  const [direction, setDirection] = useState<Direction>('decrease');
  const [baselineValue, setBaselineValue] = useState('');
  const [baselineYear, setBaselineYear] = useState('');
  const [targetValue, setTargetValue] = useState('');
  const [fyfValue, setFyfValue] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const isFinops = useMemo(
    () => KR_TYPES.find((t) => t.value === krType)?.isFinops ?? false,
    [krType],
  );

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? '');
    setKrType(editing?.krType ?? 'finops_aws');
    setUnit(editing?.unit ?? 'BRL');
    setDirection(editing?.direction ?? 'decrease');
    setBaselineValue(editing ? formatNumberBR(editing.baselineValue) : '');
    setBaselineYear(String(editing?.baselineYear ?? objectiveYear - 1));
    setTargetValue(editing ? formatNumberBR(editing.targetValue) : '');
    setFyfValue(editing ? formatNumberBR(editing.fyfValue) : '');
    setErrors({});
  }, [open, editing, objectiveYear]);

  // Quando o tipo muda para FinOps, força unidade BRL e direção "reduzir"
  useEffect(() => {
    if (isFinops) {
      setUnit('BRL');
      setDirection((d) => (d === 'decrease' ? d : 'decrease'));
    }
  }, [isFinops]);

  async function handleSubmit() {
    const parsed = schema.safeParse({
      title,
      krType,
      unit,
      direction,
      baselineValue,
      baselineYear: Number(baselineYear),
      targetValue,
      fyfValue,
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
      await upsertKeyResult({
        id: editing?.id,
        objectiveId,
        ...parsed.data,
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
      title={editing ? 'Editar KR' : 'Novo KR'}
      size="lg"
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
            placeholder="Ex.: Reduzir gasto anual AWS"
            invalid={!!errors.title}
            autoFocus
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Tipo" required error={errors.krType}>
            <Select
              value={krType}
              onChange={(e) => setKrType(e.target.value as KrType)}
              invalid={!!errors.krType}
            >
              {KR_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Direção"
            required
            error={errors.direction}
            hint={
              isFinops
                ? 'FinOps usa "reduzir" por padrão.'
                : undefined
            }
          >
            <Select
              value={direction}
              onChange={(e) => setDirection(e.target.value as Direction)}
              disabled={isFinops}
              invalid={!!errors.direction}
            >
              <option value="decrease">Reduzir</option>
              <option value="increase">Aumentar</option>
            </Select>
          </Field>
        </div>

        {!isFinops && (
          <Field label="Unidade" required error={errors.unit}>
            <Input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Ex.: BRL, %, h"
              invalid={!!errors.unit}
            />
          </Field>
        )}

        <fieldset className="space-y-4 rounded-xl border border-brand-navy/10 bg-brand-cream/40 p-4">
          <legend className="px-2 text-xs font-medium uppercase tracking-wider text-brand-navy-soft">
            Valores (em {unit === 'BRL' ? 'R$' : unit})
          </legend>

          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Baseline"
              required
              error={errors.baselineValue}
              hint="Gasto do ano passado"
            >
              <Input
                value={baselineValue}
                onChange={(e) => setBaselineValue(e.target.value)}
                placeholder="1.200.000,00"
                invalid={!!errors.baselineValue}
                inputMode="decimal"
              />
            </Field>
            <Field
              label="Ano do baseline"
              required
              error={errors.baselineYear}
            >
              <Input
                type="number"
                value={baselineYear}
                onChange={(e) => setBaselineYear(e.target.value)}
                min={2000}
                max={2100}
                invalid={!!errors.baselineYear}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Meta"
              required
              error={errors.targetValue}
              hint="Onde queremos chegar"
            >
              <Input
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                placeholder="1.000.000,00"
                invalid={!!errors.targetValue}
                inputMode="decimal"
              />
            </Field>
            <Field
              label="FYF"
              required
              error={errors.fyfValue}
              hint="Full Year Forecast atual"
            >
              <Input
                value={fyfValue}
                onChange={(e) => setFyfValue(e.target.value)}
                placeholder="1.080.000,00"
                invalid={!!errors.fyfValue}
                inputMode="decimal"
              />
            </Field>
          </div>
        </fieldset>

        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
