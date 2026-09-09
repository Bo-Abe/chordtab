'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useT } from './I18nProvider';

/** Connexion par lien magique (e-mail) ou Google. */
export default function LoginForm({ next }: { next: string }) {
  const t = useT();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  /**
   * Lien de retour envoyé dans l'e-mail de connexion.
   *
   * L'origine du navigateur passe **avant** `NEXT_PUBLIC_SITE_URL` : le lien
   * suit alors toujours le domaine depuis lequel on se connecte — production,
   * préversion ou local — sans dépendre d'une variable d'environnement à tenir
   * à jour. Une variable restée sur `localhost` envoyait sinon des liens de
   * connexion vers localhost depuis le site en ligne.
   *
   * Cette origine doit figurer dans les *Redirect URLs* de Supabase : sinon
   * Supabase l'ignore sans rien dire et retombe sur son *Site URL*.
   */
  const redirectTo = () => {
    const base =
      typeof window !== 'undefined'
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SITE_URL || '';
    return `${base}/auth/callback?next=${encodeURIComponent(next)}`;
  };

  const sendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setState('sending');
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirectTo() }
    });
    if (error) {
      setError(error.message);
      setState('idle');
      return;
    }
    setState('sent');
  };

  const signInWithGoogle = async () => {
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectTo() }
    });
    if (error) setError(error.message);
  };

  if (state === 'sent') {
    return (
      <div className="card stack">
        <strong className="success">{t('login.sent')}</strong>
        <p className="muted">{t('login.sentHelp', { email })}</p>
        <button className="btn" onClick={() => setState('idle')}>{t('login.resend')}</button>
      </div>
    );
  }

  return (
    <div className="stack">
      <form className="card stack" onSubmit={sendMagicLink}>
        <div className="field">
          <label htmlFor="email">{t('login.email')}</label>
          <input
            id="email"
            className="input"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vous@example.com"
          />
        </div>
        <button className="btn primary" type="submit" disabled={state === 'sending'}>
          {state === 'sending' ? t('common.sending') : t('login.sendLink')}
        </button>
        <p className="muted" style={{ fontSize: 13 }}>
          {t('login.noPassword')}
        </p>
      </form>

      <button className="btn" onClick={signInWithGoogle}>{t('login.google')}</button>

      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
