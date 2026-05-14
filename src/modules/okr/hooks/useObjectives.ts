import { useLiveQuery } from 'dexie-react-hooks';
import { listObjectives } from '../repo';

export function useObjectives(year: number) {
  return useLiveQuery(() => listObjectives(year), [year], []);
}
