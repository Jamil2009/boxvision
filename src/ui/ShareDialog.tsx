import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/context';
import { Icon } from './Icon';
import { cardBlob, renderCard, type CardData } from './shareCard';

interface ShareDialogProps {
  data: CardData;
  fileName: string;
  onClose: () => void;
}

/**
 * Shows the round card and hands it on: the phone's share sheet where there is one (WeChat,
 * Instagram, messages), otherwise a saved PNG. The picture is made on the device.
 */
export function ShareDialog({ data, fileName, onClose }: ShareDialogProps) {
  const { t } = useI18n();
  const s = t.share;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    dialogRef.current?.showModal();
    let url: string | null = null;
    let alive = true;
    void renderCard(data)
      .then(cardBlob)
      .then((blob) => {
        if (!alive || !blob) return;
        url = URL.createObjectURL(blob);
        setCard({ blob, url });
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data]);

  const file = card ? new File([card.blob], fileName, { type: 'image/png' }) : null;
  const canShare =
    file !== null &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] });

  const share = async (): Promise<void> => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: 'BoxVision' });
    } catch {
      // Cancelled by the athlete: nothing to report.
    }
  };

  const save = (): void => {
    if (!card) return;
    const a = document.createElement('a');
    a.href = card.url;
    a.download = fileName;
    a.click();
    setStatus(s.saved);
  };

  return (
    <dialog
      ref={dialogRef}
      className="share"
      aria-labelledby="share-title"
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop (the dialog itself, outside the panel) closes it.
        if (e.target === dialogRef.current) dialogRef.current.close();
      }}
    >
      <div className="share__panel">
        <h2 id="share-title" className="card__title">
          {s.title}
        </h2>
        <div className="share__preview">
          {card ? (
            <img src={card.url} alt={s.alt} width={1080} height={1350} />
          ) : (
            <span className="spinner" aria-label={s.making} />
          )}
        </div>
        <div className="share__actions">
          {canShare && (
            <button type="button" className="btn btn--primary" onClick={() => void share()}>
              <Icon name="upload" size={18} />
              {s.send}
            </button>
          )}
          <button
            type="button"
            className={canShare ? 'btn btn--secondary' : 'btn btn--primary'}
            disabled={!card}
            onClick={save}
          >
            <Icon name="download" size={18} />
            {s.save}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => dialogRef.current?.close()}
          >
            {s.close}
          </button>
        </div>
        <p className="panel__hint share__status" role="status">
          {status || s.private}
        </p>
      </div>
    </dialog>
  );
}
