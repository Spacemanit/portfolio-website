// Facts used across the site. Anything in [brackets] is a placeholder that Eklavya replaces
// before launch. Don't add real facts here (wins, roles, dates) until Eklavya provides them.
export const site = {
  name: 'Eklavya Nathani',
  role: 'UI/UX Designer',
  description: '[site description for search results]',
  // Stand-in copy that matches the two groups of work on the canvas, until Eklavya writes their own.
  shortText: 'I design apps and websites, and the brands that go with them.',
  about: '[about me]',
  email: 'eklavya.nathani@gmail.com',
  resume: '/Eklavya-Nathani-Resume.pdf',
  linkedin: null as string | null, // full profile URL, e.g. https://www.linkedin.com/in/...
  // The two groups of work on the canvas. Where they sit is in src/config/canvas-layout.ts.
  areas: {
    product: { heading: 'UI/UX', line: '[a few words on this section]' },
    brand: { heading: 'Branding', line: '[a few words on this section]' },
  },
  credits: [
    { label: 'Paper texture: Paper002 from ambientCG, CC0', href: 'https://ambientcg.com/view?id=Paper002' },
  ],
};
