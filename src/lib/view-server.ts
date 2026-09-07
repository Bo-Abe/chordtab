import { cookies } from 'next/headers';
import { DEFAULT_VIEW, VIEW_COOKIE, isViewMode, type ViewMode } from './view';

/** Mode d'affichage courant, lu dans le cookie posé par la bascule. */
export async function getViewMode(): Promise<ViewMode> {
  const store = await cookies();
  const value = store.get(VIEW_COOKIE)?.value;
  return isViewMode(value) ? value : DEFAULT_VIEW;
}
