import { useEffect } from 'react';

/** The page is light and of its own, whatever the app's theme (and past the page's end). */
export function usePortalPage(title: string | null): void {
  useEffect(() => {
    document.documentElement.classList.add('portal-page');
    return () => {
      document.documentElement.classList.remove('portal-page');
    };
  }, []);
  useEffect(() => {
    if (title !== null) document.title = title;
  }, [title]);
}
