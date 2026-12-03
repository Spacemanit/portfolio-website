// The fixes from the 2026-12-03 audit (notes/perf-audit.md) are tried on /test before the home
// page gets them. Home.astro's `trial` prop marks the page with data-trial on the html element,
// and the scripts that changed ask here which way to behave.

/** Whether this page is trying the audit's fixes. */
export const onTrial = () => document.documentElement.hasAttribute('data-trial');

/**
 * Whether a suspect has been turned off for the blackout hunt, with ?off= in the address (a
 * comma-separated list such as ?off=hint,mask). Only on a trial page.
 */
export const isOff = (name: string) => onTrial() && (document.documentElement.dataset.off ?? '').split(' ').includes(name);
