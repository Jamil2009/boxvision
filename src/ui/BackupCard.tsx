import { useRef, useState } from 'react';
import { historySaved, replaceHistory } from '../app/historyStore';
import { readAll as readAllLabels, writeAll as writeAllLabels } from '../app/labelStore';
import { MAX_BACKUP_BYTES, makeBackup, mergeBackup, parseBackup } from '../core/backup';
import type { HistoryEntry } from '../core/history';
import { useI18n } from '../i18n/context';
import { download } from './download';
import { Icon } from './Icon';

interface BackupCardProps {
  entries: readonly HistoryEntry[];
  /** Called with the merged history after an import. */
  onImported: (entries: HistoryEntry[]) => void;
}

type Status = { kind: 'ok' | 'error'; text: string } | null;

/**
 * Moves rounds and labels to another device as one file. The file never leaves the athlete's
 * hands: no account, no server.
 */
export function BackupCard({ entries, onImported }: BackupCardProps) {
  const { t } = useI18n();
  const b = t.backup;
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>(null);

  const exportFile = (): void => {
    const day = new Date().toISOString().slice(0, 10);
    const file = makeBackup(entries, readAllLabels(), new Date());
    download(`boxvision-backup-${day}.json`, JSON.stringify(file), 'application/json');
    setStatus({ kind: 'ok', text: b.exported(entries.length) });
  };

  const importFile = async (f: File): Promise<void> => {
    const backup = f.size <= MAX_BACKUP_BYTES ? parseBackup(await f.text()) : null;
    if (!backup) {
      setStatus({ kind: 'error', text: b.notBackup });
      return;
    }
    const merged = mergeBackup(entries, readAllLabels(), backup);
    const labelsOk = writeAllLabels(merged.labels);
    onImported(replaceHistory(merged.history));
    if (!labelsOk || !historySaved()) {
      setStatus({ kind: 'error', text: b.storageFull });
      return;
    }
    setStatus({
      kind: 'ok',
      text:
        merged.roundsAdded === 0 && merged.videosUpdated === 0 && merged.roundsSkipped === 0
          ? b.nothingNew
          : b.imported(merged.roundsAdded, merged.videosUpdated) +
            (merged.roundsSkipped > 0 ? ` ${b.skipped(merged.roundsSkipped)}` : ''),
    });
  };

  return (
    <section className="card backup">
      <div className="backup__text">
        <h2 className="card__title">{b.title}</h2>
        <p className="card__subtitle">{b.subtitle}</p>
      </div>
      <div className="backup__actions">
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={entries.length === 0}
          onClick={exportFile}
        >
          <Icon name="download" size={16} />
          {b.export}
        </button>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => inputRef.current?.click()}
        >
          <Icon name="upload" size={16} />
          {b.import}
        </button>
      </div>
      <p
        className={`backup__status${status?.kind === 'error' ? ' backup__status--error' : ''}`}
        role="status"
        aria-live="polite"
      >
        {status && <Icon name={status.kind === 'ok' ? 'check' : 'alert'} size={14} />}
        {status?.text}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importFile(f);
          e.target.value = '';
        }}
      />
    </section>
  );
}
