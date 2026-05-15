import { useEffect, useState } from 'react';
import { z } from 'zod';
import { Modal } from '@/ui/Modal';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Input } from '@/ui/Input';

const schema = z.object({
  reason: z.string().trim().min(3, 'Informe ao menos 3 caracteres').max(500),
});

type CancelTaskModalProps = {
  open: boolean;
  taskName: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
};

export function CancelTaskModal({
  open,
  taskName,
  onClose,
  onConfirm,
}: CancelTaskModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setError(undefined);
      setSubmitting(false);
    }
  }, [open]);

  async function handleConfirm() {
    const parsed = schema.safeParse({ reason });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm(parsed.data.reason);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cancelar tarefa"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Voltar
          </Button>
          <Button variant="danger" onClick={handleConfirm} disabled={submitting}>
            Confirmar cancelamento
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-brand-navy-soft">
        Cancelar <strong className="text-brand-navy">{taskName}</strong>?
      </p>
      <Field label="Motivo" required error={error}>
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ex.: Time decidiu adiar para Q3"
          invalid={!!error}
          autoFocus
        />
      </Field>
    </Modal>
  );
}
