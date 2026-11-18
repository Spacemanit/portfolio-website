// Breakpoints are written once as @custom-media in tokens.css. The global-data plugin hands
// that file to every stylesheet so any component can use them, and custom-media swaps them
// for the real media query at build time.
import globalData from '@csstools/postcss-global-data';
import customMedia from 'postcss-custom-media';

export default {
  plugins: [globalData({ files: ['./src/styles/tokens.css'] }), customMedia()],
};
