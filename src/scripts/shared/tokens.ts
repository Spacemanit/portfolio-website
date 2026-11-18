// Read design tokens in scripts. Tokens registered with @property in tokens.css come back as
// real pixels or milliseconds, so there is maths to do with them even if they were written in rem.

const root = () => getComputedStyle(document.documentElement);

/** A <length> token, in pixels. */
export const readLength = (name: string) => parseFloat(root().getPropertyValue(name)) || 0;

/** A <time> token, in milliseconds. */
export const readTime = (name: string) => {
  const v = root().getPropertyValue(name).trim();
  return v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000;
};

/** A plain number token, such as an ink strength. */
export const readNumber = (name: string) => Number(root().getPropertyValue(name)) || 0;

/** A token as written, such as a colour. */
export const readValue = (name: string) => root().getPropertyValue(name).trim();

export interface Shadow {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
}

/** A box-shadow token such as --shadow-lifted, split into its layers, with lengths in px. */
export function readShadow(name: string): Shadow[] {
  const rem = parseFloat(root().fontSize);
  const px = (v: string) => (v.endsWith('rem') ? parseFloat(v) * rem : parseFloat(v)) || 0;
  return readValue(name)
    .split(/,(?![^(]*\))/)
    .map((layer) => {
      const color = /rgba?\([^)]*\)|#[0-9a-f]+/i.exec(layer)?.[0] ?? 'black';
      const [x = '0', y = '0', blur = '0', spread = '0'] = layer.replace(color, '').trim().split(/\s+/);
      return { x: px(x), y: px(y), blur: px(blur), spread: px(spread), color };
    });
}

/** Run the callback again when the window or the browser font size changes, so lengths stay right. */
export function onTokensChange(callback: () => void) {
  window.addEventListener('resize', callback);
  // A change to the browser's default font size resizes the root element without a window resize.
  const probe = new ResizeObserver(callback);
  probe.observe(document.documentElement);
  return () => {
    window.removeEventListener('resize', callback);
    probe.disconnect();
  };
}
