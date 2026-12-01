// Facts used across the site. Anything in [brackets] is a placeholder that Eklavya replaces
// before launch. Don't add real facts here (wins, roles, dates) until Eklavya provides them.
export const site = {
  name: 'Eklavya Nathani',
  role: 'UI/UX Designer',
  description: 'Eklavya Nathani is a UI/UX designer in Kolkata who designs apps, websites and brand identities.',
  // Drafted from the résumé on 2026-11-19, with the Kolkata and AI lines Eklavya asked for.
  shortText:
    "I'm based in Kolkata and study computer science at VIT Vellore. I design apps, websites and brand identities, and I love turning those designs into real components using AI.",
  about: '[about me]',
  email: 'eklavya.nathani@gmail.com',
  resume: '/Eklavya-Nathani-Resume.pdf',
  linkedin: null as string | null, // full profile URL, e.g. https://www.linkedin.com/in/...
  // The two groups of work on the canvas. Where they sit is in src/config/canvas-layout.ts.
  areas: {
    product: { heading: 'UI/UX Design', line: 'Apps and websites, designed screen by screen in Figma' },
    brand: { heading: 'Brand Design', line: 'Logos, labels and identities for a drink and a pizza shop' },
  },
  credits: [
    { label: 'Paper texture: Paper002 from ambientCG, CC0', href: 'https://ambientcg.com/view?id=Paper002' },
  ],
};
