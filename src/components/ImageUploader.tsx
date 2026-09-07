'use client';

import { useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useT } from './I18nProvider';

interface Props {
  bucket: 'avatars' | 'covers';
  value: string | null;
  onChange: (url: string | null) => void;
  label: string;
  /** taille max en Mo */
  maxMB?: number;
  /** aperçu carré (avatar) ou 16/9 (pochette) */
  shape?: 'circle' | 'wide';
}

/**
 * Envoi d'une image vers Supabase Storage, dans le dossier de l'utilisateur.
 * Les policies Storage n'autorisent l'écriture que sous `<auth.uid()>/…`.
 */
export default function ImageUploader({
  bucket,
  value,
  onChange,
  label,
  maxMB = 2,
  shape = 'wide'
}: Props) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** chemin interne d'un fichier de ce bucket, s'il en vient */
  const storagePath = (url: string | null): string | null => {
    if (!url) return null;
    const marker = `/storage/v1/object/public/${bucket}/`;
    const i = url.indexOf(marker);
    return i < 0 ? null : decodeURIComponent(url.slice(i + marker.length));
  };

  const pick = async (file: File) => {
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError(t('upload.notAnImage'));
      return;
    }
    if (file.size > maxMB * 1024 * 1024) {
      setError(t('upload.tooBig', { max: maxMB }));
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const {
      data: { user }
    } = await supabase.auth.getUser();
    if (!user) {
      setError(t('upload.signInRequired'));
      setBusy(false);
      return;
    }

    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;

    const { error: upErr } = await supabase.storage
      .from(bucket)
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) {
      setError(upErr.message);
      setBusy(false);
      return;
    }

    const previous = storagePath(value);
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    onChange(data.publicUrl);

    // ménage : on retire l'ancien fichier s'il venait du même bucket
    if (previous) await supabase.storage.from(bucket).remove([previous]);

    setBusy(false);
  };

  return (
    <div className="uploader">
      <div className={`uploader-preview ${shape}`}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" />
        ) : (
          <span className="muted">{t('upload.noImage')}</span>
        )}
      </div>

      <div className="stack" style={{ gap: 6 }}>
        <span className="muted" style={{ fontSize: 12 }}>{label}</span>
        <div className="row">
          <button type="button" className="btn sm" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? t('upload.uploading') : value ? t('upload.replace') : t('upload.choose')}
          </button>
          {value && (
            <button
              type="button"
              className="btn sm danger"
              disabled={busy}
              onClick={async () => {
                const previous = storagePath(value);
                onChange(null);
                if (previous) {
                  const supabase = createClient();
                  await supabase.storage.from(bucket).remove([previous]);
                }
              }}
            >
              {t('common.remove')}
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void pick(f);
          }}
        />
        {error && <span className="error" role="alert">{error}</span>}
      </div>
    </div>
  );
}
