import { useRef } from 'react';
import { toast } from 'sonner';
import { Button } from './Button';
import {
  buildBackup,
  downloadBackup,
  parseBackup,
  restoreBackup,
} from '@/db/backup';
import { useBackupStore } from '@/db/backupStore';

export function BackupActions() {
  const markExported = useBackupStore((s) => s.markExported);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleExport() {
    try {
      const backup = await buildBackup();
      downloadBackup(backup);
      markExported(backup.exportedAt);
      toast.success('Backup exportado', {
        description: `${backup.objectives.length} objetivo(s), ${backup.keyResults.length} KR(s), ${backup.actualEntries.length} lançamento(s).`,
      });
    } catch (err) {
      toast.error('Falha ao exportar', {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  }

  function triggerImport() {
    fileInputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite re-selecionar o mesmo arquivo
    if (!file) return;
    if (
      !window.confirm(
        'Importar este arquivo vai substituir TODOS os dados atuais (objetivos, KRs e lançamentos). Continuar?',
      )
    ) {
      return;
    }
    try {
      const text = await file.text();
      const backup = parseBackup(text);
      const summary = await restoreBackup(backup);
      toast.success('Backup importado', {
        description: `${summary.objectives} objetivo(s), ${summary.keyResults} KR(s), ${summary.actualEntries} lançamento(s).`,
      });
    } catch (err) {
      toast.error('Falha ao importar', {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return (
    <div className="flex gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={handleFileChange}
      />
      <Button variant="secondary" onClick={triggerImport} size="sm">
        Importar JSON
      </Button>
      <Button onClick={handleExport} size="sm">
        Exportar JSON
      </Button>
    </div>
  );
}
