import type { ReactNode } from 'react';

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
};

export function Field({ label, hint, error, required, children }: FieldProps) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs font-medium uppercase tracking-wider text-brand-navy-soft">
        {label}
        {required && <span className="ml-0.5 text-brand-orange">*</span>}
      </span>
      {children}
      {hint && !error && <span className="block text-xs text-brand-navy-soft">{hint}</span>}
      {error && <span className="block text-xs text-brand-danger">{error}</span>}
    </label>
  );
}
