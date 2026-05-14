import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { Modal } from '@/ui/Modal';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Input } from '@/ui/Input';
import { Select } from '@/ui/Select';
import type { Direction, KeyResult, KrType } from '@/db/schema';
import { upsertKeyResult } from '../repo';
import { parseToCents } from '../lib/money';
import { UNIT_OPTIONS, formatUnitNumber, getUnit } from '../lib/units';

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

const optionalCents = z
  .string()
  .transform((v, ctx) => {
    const trimmed = v.trim();
    if (trimmed === '') return undefined;
    const parsed = parseToCents(trimmed);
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
  budgetValue: optionalCents,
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
    | 'fyfValue'
    | 'budgetValue',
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
  const [budgetValue, setBudgetValue] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const isFinops = useMemo(
    () => KR_TYPES.find((t) => t.value === krType)?.isFinops ?? false,
    [krType],
  );

  const unitInfo = useMemo(() => getUnit(unit), [unit]);
  const placeholderTarget = useMemo(() => formatUnitNumber(100_000 * 100, unit), [unit]);
  const placeholderBaseline = useMemo(() => formatUnitNumber(120_000 * 100, unit), [unit]);
  const placeholderFyf = useMemo(() => formatUnitNumber(110_000 * 100, unit), [unit]);

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? '');
    setKrType(editing?.krType ?? 'finops_aws');
    setUnit(editing?.unit ?? 'BRL');
    setDirection(editing?.direction ?? 'decrease');
    setBaselineValue(editing ? formatUnitNumber(editing.baselineValue, editing.unit) : '');
    setBaselineYear(String(editing?.baselineYear ?? objectiveYear - 1));
    setTargetValue(editing ? formatUnitNumber(editing.targetValue, editing.unit) : '');
    setFyfValue(editing ? formatUnitNumber(editing.fyfValue, editing.unit) : '');
    setBudgetValue(
      editing?.budgetValue != null
        ? formatUnitNumber(editing.budgetValue, editing.unit)
        : '',
    );
    setErrors({});
  }, [open, editing, objectiveYear]);

  // FinOps mantém direção "reduzir" como padrão.
  useEffect(() => {
    if (isFinops) {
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
      budgetValue,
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
        monthlyTargets: editing?.monthlyTargets,
        ...parsed.data,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  const unitLegend = unitInfo.prefix
    ? unitInfo.prefix.trim()
    : unitInfo.suffix
      ? unitInfo.suffix.trim()
      : unitInfo.code;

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
            hint={isFinops ? 'FinOps usa "reduzir" por padrão.' : undefined}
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

        <Field
          label="Unidade do valor"
          required
          error={errors.unit}
          hint="Define como os valores serão exibidos no app inteiro."
        >
          <Select
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            invalid={!!errors.unit}
          >
            {UNIT_OPTIONS.map((u) => (
              <option key={u.code} value={u.code}>
                {u.label}
              </option>
            ))}
          </Select>
        </Field>

        <fieldset className="space-y-4 rounded-xl border border-brand-navy/10 bg-brand-cream/40 p-4">
          <legend className="px-2 text-xs font-medium uppercase tracking-wider text-brand-navy-soft">
            Valores (em {unitLegend})
          </legend>

          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Baseline"
              required
              error={errors.baselineValue}
              hint="Valor de referência do ano passado"
            >
              <Input
                value={baselineValue}
                onChange={(e) => setBaselineValue(e.target.value)}
                placeholder={placeholderBaseline}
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
                placeholder={placeholderTarget}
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
                placeholder={placeholderFyf}
                invalid={!!errors.fyfValue}
                inputMode="decimal"
              />
            </Field>
          </div>

          <Field
            label="Orçado"
            error={errors.budgetValue}
            hint="Valor planejado/aprovado para o ano (opcional)"
          >
            <Input
              value={budgetValue}
              onChange={(e) => setBudgetValue(e.target.value)}
              placeholder={placeholderTarget}
              invalid={!!errors.budgetValue}
              inputMode="decimal"
            />
          </Field>
        </fieldset>

        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
