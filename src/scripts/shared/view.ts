// Remembers which view a visitor chose. The first-visit decision itself is the inline script in
// Base.astro, because it has to run before anything draws.

export type View = 'simple' | 'interactive';

export const saveView = (view: View) => {
  try {
    localStorage.setItem('view', view);
  } catch {
    // Private mode can block storage. The address still carries the view.
  }
};

/** Save the choice the moment the switcher is used, before the browser moves to the other page. */
export function rememberSwitcherChoice() {
  const link = document.querySelector<HTMLAnchorElement>('[data-switcher]');
  link?.addEventListener('click', () => saveView(link.dataset.switcher as View));
}
