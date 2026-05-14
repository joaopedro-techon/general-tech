import { useLiveQuery } from 'dexie-react-hooks';
import type { ActualEntry } from '@/db/schema';
import { listActuals } from '../repo';

export type ActualsByMonth = Record<number, ActualEntry>;

export function useActuals(
  keyResultId: number | null,
  year: number,
): { entries: ActualEntry[]; byMonth: ActualsByMonth } {
  const entries = useLiveQuery(
    () => (keyResultId == null ? [] : listActuals(keyResultId, year)),
    [keyResultId, year],
    [],
  );

  const byMonth: ActualsByMonth = {};
  for (const e of entries) byMonth[e.periodMonth] = e;

  return { entries, byMonth };
}
