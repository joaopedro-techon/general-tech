import { useLiveQuery } from 'dexie-react-hooks';
import { listKeyResults } from '../repo';

export function useKeyResults(objectiveId: number | null) {
  return useLiveQuery(
    () => (objectiveId == null ? [] : listKeyResults(objectiveId)),
    [objectiveId],
    [],
  );
}
