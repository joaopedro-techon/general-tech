import { db } from './client';
import { resetDb, seedDevData } from './seed';
import * as okrRepo from '@/modules/okr/repo';

type GerenciaDevApi = {
  db: typeof db;
  okr: typeof okrRepo;
  seed: typeof seedDevData;
  reset: typeof resetDb;
};

declare global {
  interface Window {
    gerencia?: GerenciaDevApi;
  }
}

export function exposeDevConsole(): void {
  window.gerencia = {
    db,
    okr: okrRepo,
    seed: seedDevData,
    reset: resetDb,
  };

  // eslint-disable-next-line no-console
  console.info(
    '%c[gerencia]%c dev console pronto. Tente: await gerencia.seed(), await gerencia.okr.listObjectives(2026)',
    'color:#F77F00;font-weight:bold',
    'color:inherit',
  );
}
