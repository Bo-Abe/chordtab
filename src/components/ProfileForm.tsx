'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateProfile } from '@/app/actions/profile';
import { profileAvatar } from '@/lib/avatar';
import type { Profile } from '@/lib/types';
import { useT } from './I18nProvider';

export default function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const t = useT();
  const [username, setUsername] = useState(profile.username);
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  /* aperçu vivant : l'avatar suit ce qui est tapé, sans attendre la sauvegarde */
  const avatarPreview = profileAvatar({
    id: profile.id,
    username: username || profile.username,
    display_name: displayName || username,
    avatar_url: profile.avatar_url
  });

  const save = () =>
    startTransition(async () => {
      setError(null);
      setNotice(null);
      const res = await updateProfile({
        username,
        display_name: displayName,
        bio,
        // l'envoi de photo est désactivé : on conserve la valeur existante
        avatar_url: profile.avatar_url
      });
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      setNotice(t('profile.saved'));
      router.refresh();
    });

  return (
    <div className="stack card">
      <div className="avatar-preview">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="avatar lg" src={avatarPreview} alt="" width={96} height={96} />
        <div>
          <strong>{t('profile.avatar')}</strong>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {t('profile.avatarGenerated')}
          </p>
        </div>
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="u">{t('profile.username')} *</label>
          <input
            id="u"
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            placeholder={t('profile.usernamePlaceholder')}
            autoComplete="username"
          />
          <span className="muted" style={{ fontSize: 12 }}>{t('profile.usernameHint')}</span>
        </div>
        <div className="field">
          <label htmlFor="dn">{t('profile.displayName')}</label>
          <input
            id="dn"
            className="input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={t('profile.displayNamePlaceholder')}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="bio">{t('profile.bio')}</label>
        <textarea
          id="bio"
          className="input"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder={t('profile.bioPlaceholder')}
        />
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="success" role="status">{notice}</p>}

      <div className="row">
        <button className="btn primary" disabled={pending} onClick={save}>
          {t('common.save')}
        </button>
      </div>
    </div>
  );
}
