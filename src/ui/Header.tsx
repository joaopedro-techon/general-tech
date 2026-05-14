import { BackupActions } from './BackupActions';

type HeaderProps = {
  title: string;
  year: number;
  onYearChange: (year: number) => void;
};

export function Header({ title, year, onYearChange }: HeaderProps) {
  const currentYear = new Date().getFullYear();
  const years = [currentYear - 1, currentYear, currentYear + 1];

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-brand-navy/10 bg-brand-white px-8">
      <div className="flex items-center gap-4">
        <div>
          <h1 className="text-lg font-semibold leading-tight">{title}</h1>
          <p className="text-xs text-brand-navy-soft">Ano fiscal</p>
        </div>
        <select
          value={year}
          onChange={(e) => onYearChange(Number(e.target.value))}
          className="rounded-lg border border-brand-navy/15 bg-brand-white px-3 py-1.5 text-sm font-medium text-brand-navy focus:border-brand-orange focus:outline-none"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <BackupActions />
    </header>
  );
}
