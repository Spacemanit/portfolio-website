// The résumé's pages, as SVGs made from the PDF (see the README for how to remake them). Each comes
// with its size from its viewBox, so the page lies at the PDF's own shape.

const urls = import.meta.glob<string>('../../assets/resume/page-*.svg', { eager: true, query: '?url', import: 'default' });
const sources = import.meta.glob<string>('../../assets/resume/page-*.svg', { eager: true, query: '?raw', import: 'default' });

export const resumePages = Object.keys(urls)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  .map((file) => {
    const [, , width, height] = (sources[file].match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 612 792').split(/[\s,]+/).map(Number);
    return { src: urls[file], width, height };
  });
