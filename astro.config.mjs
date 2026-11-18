import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';

// Fonts are downloaded at build time and served from this site. The picks come from /test.
// tokens.css maps each family's variable to a role (--font-display, --font-hand and so on).
export default defineConfig({
  integrations: [mdx()],
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'EB Garamond',
      cssVariable: '--font-eb-garamond',
      weights: ['400 800'],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['Garamond', 'Georgia', 'serif'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'Homemade Apple',
      cssVariable: '--font-homemade-apple',
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Segoe Script', 'cursive'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'DM Sans',
      cssVariable: '--font-dm-sans',
      weights: ['400 700'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['system-ui', 'sans-serif'],
    },
  ],
});
