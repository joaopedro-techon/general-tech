import { create } from 'zustand';
import { readLastExportAt, writeLastExportAt } from './backup';

type BackupState = {
  lastExportAt: string | null;
  markExported: (iso?: string) => void;
};

export const useBackupStore = create<BackupState>((set) => ({
  lastExportAt: readLastExportAt(),
  markExported: (iso = new Date().toISOString()) => {
    writeLastExportAt(iso);
    set({ lastExportAt: iso });
  },
}));
