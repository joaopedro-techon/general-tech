import { useBackupStore } from '@/db/backupStore';

export function BackupBanner() {
  const lastExportAt = useBackupStore((s) => s.lastExportAt);

  if (lastExportAt != null) return null;

  return (
    <div className="border-b border-brand-orange/30 bg-brand-orange/15 px-8 py-2 text-sm text-brand-navy">
      <strong className="font-semibold">Lembre-se de exportar JSON regularmente.</strong>{' '}
      Os dados ficam no IndexedDB do browser; um backup do arquivo é a única forma segura de
      recuperar caso os dados de site sejam limpos. Use o botão{' '}
      <span className="font-semibold">Exportar JSON</span> no canto superior direito.
    </div>
  );
}
