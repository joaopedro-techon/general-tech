import { forwardRef, type InputHTMLAttributes } from 'react';
import clsx from 'clsx';

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid, className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={clsx(
        'block w-full rounded-lg border bg-brand-white px-3 py-2 text-sm text-brand-navy placeholder:text-brand-navy-soft/60 focus:outline-none focus:ring-2',
        invalid
          ? 'border-brand-danger focus:border-brand-danger focus:ring-brand-danger/20'
          : 'border-brand-navy/15 focus:border-brand-orange focus:ring-brand-orange/30',
        className,
      )}
      {...rest}
    />
  );
});
