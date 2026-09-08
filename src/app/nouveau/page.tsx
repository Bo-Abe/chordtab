import SongEditor from '@/components/SongEditor';
import { getT } from '@/lib/i18n-server';
import { listCountries } from '@/lib/countries-server';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('editor.newTitle') };
}

export default async function NewSongPage() {
  const { t } = await getT();
  const countries = await listCountries();

  return (
    <main className="container wide">
      <h1>{t('editor.newTitle')}</h1>
      <p className="muted">{t('editor.newIntro')}</p>
      <SongEditor countries={countries} />
    </main>
  );
}
