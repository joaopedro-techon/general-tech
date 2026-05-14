import { forwardRef, type SelectHTMLAttributes } from 'react';
import clsx from 'clsx';

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  invalid?: boolean;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { invalid, className, children, ...rest },
  ref,
) {
  return (
    <select
      ref={ref}
      className={clsx(
        'block w-full rounded-lg border bg-brand-white px-3 py-2 text-sm text-brand-navy focus:outline-none focus:ring-2',
        invalid
          ? 'border-brand-danger focus:border-brand-danger focus:ring-brand-danger/20'
          : 'border-brand-navy/15 focus:border-brand-orange focus:ring-brand-orange/30',
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
});
