// Opens the résumé for reading (ResumeView.astro) when the sheet on the desk is clicked. The sheet
// is picked up first, the way a print is before its work opens, so the crease flattens as it
// rises. It's set back down on the paper once the view closes.
//
// The view has an address (#resume), so the back button closes it and a shared link opens it.

import { RESUME_SHARPEN_WAIT } from '../../config/desk-objects';

interface CardLookup {
  pickUp: (el: HTMLElement) => Promise<void>;
  setDown: (el: HTMLElement, tilt: number) => void;
}

const HASH = '#resume';

export function createResumeView(cards: CardLookup) {
  const dialog = document.querySelector<HTMLDialogElement>('[data-resume-view]');
  const template = document.querySelector<HTMLTemplateElement>('template[data-resume-pages]');
  const sheet = document.querySelector<HTMLElement>('[data-resume-open]');
  if (!dialog || !template || !sheet) return;
  const body = dialog.querySelector<HTMLElement>('[data-resume-body]')!;
  const closeButton = dialog.querySelector<HTMLButtonElement>('[data-resume-close]')!;

  let pushed = false;
  let raised = false;
  let opening = false;

  const open = ({ push = true } = {}) => {
    if (dialog.open) return;
    // The pages are only put in the first time, so their pictures load when they're asked for.
    if (!body.childElementCount) body.append(template.content.cloneNode(true));
    dialog.showModal();
    dialog.scrollTop = 0;
    if (push) history.pushState({ resume: true }, '', HASH);
    pushed = push;
  };

  // Going back closes it through popstate when opening added an entry, so the address and the
  // view always agree.
  const requestClose = () => {
    if (pushed) history.back();
    else dialog.close();
  };

  closeButton.addEventListener('click', requestClose);
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    requestClose();
  });
  dialog.addEventListener('close', () => {
    if (location.hash === HASH) history.replaceState(history.state, '', location.pathname + location.search);
    pushed = false;
    if (raised) cards.setDown(sheet, 0);
    raised = false;
    sheet.focus({ preventScroll: true });
  });
  window.addEventListener('popstate', () => {
    if (location.hash === HASH) open({ push: false });
    else if (dialog.open) dialog.close();
  });

  sheet.addEventListener('click', () => {
    if (opening || dialog.open) return;
    opening = true;
    raised = true;
    cards.pickUp(sheet).then(() => {
      opening = false;
      open();
    });
  });

  if (location.hash === HASH) open({ push: false });

  // The sheet's picture is sized for the opening scale, so zooming in, with the browser or a pinch,
  // magnified a small file. It's the one page a visitor came to read, so once the page has loaded
  // the largest file is fetched in the background. The browser keeps showing the small one until
  // the large one has arrived. Both halves show the same file, so it downloads once.
  const sharpen = () => {
    for (const img of sheet.querySelectorAll('img')) {
      const widths = img.srcset.split(',').map((c) => parseFloat(c.trim().split(/\s+/)[1]) || 0);
      const widest = Math.max(...widths);
      if (widest > 0) img.sizes = `${widest}px`;
    }
  };
  const later = () => ('requestIdleCallback' in window ? requestIdleCallback(sharpen, { timeout: RESUME_SHARPEN_WAIT }) : setTimeout(sharpen, RESUME_SHARPEN_WAIT));
  if (document.readyState === 'complete') later();
  else addEventListener('load', later, { once: true });
}
