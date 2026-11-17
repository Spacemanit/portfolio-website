// Idea sprint, shared data. Facts come from src/data/projects.ts.
const P = [
  { slug: "ffcs", name: "FFCS-inator", meta: "Design and front-end, CodeChef VIT, 2026",
    line: "Improvements to the timetable planner VIT students use before registration. 33 UX changes, designed in Figma and built in code.",
    short: "33 UX changes to VIT's timetable planner, designed and built.", facts: ["33 UX changes", "60 commits"], img: null, glow: "210,196,247" },
  { slug: "wivme", name: "Wivme AI", meta: "UI/UX intern, VIT TBI, 2024 to 2025",
    line: "A bite-size learning app for an AI startup. 15+ screens and the visual identity, made in 4 weeks.",
    short: "A bite-size learning app. 15+ screens and the identity in 4 weeks.", facts: ["15+ screens", "4 weeks"], img: "../img/wivme.webp", pos: "50% 50%", glow: "183,227,107" },
  { slug: "udemy", name: "Udemy redesign", meta: "UX study, 2026",
    line: "Why the Udemy app's home screen feels cluttered, and a redesign that puts the courses you're taking first.",
    short: "A redesign that puts the courses you're taking first.", facts: ["5 fixes", "UX study"], img: "../img/udemy.webp", pos: "50% 50%", glow: "164,83,240" },
  { slug: "osca", name: "OSCA landing page", meta: "Web design, GDG-VIT, 2026",
    line: "The landing page for GDG-VIT's 2026 open-source project cycle.",
    short: "The landing page for GDG-VIT's 2026 open-source cycle.", facts: ["Landing page", "GDG-VIT"], img: "../img/osca.webp", pos: "50% 0%", glow: "47,174,92" },
  { slug: "data-deletion", name: "Data deletion app", meta: "UX concept",
    line: "An app that finds your personal data online and deletes it. 13 screens, from landing to confirmation.",
    short: "An app that finds your data online and deletes it. 13 screens.", facts: ["13 screens", "Concept"], img: "../img/datawipe.webp", pos: "22% 27%", glow: "255,217,46" },
];
const WINS = [
  ["Smart India Hackathon 2026", "National round qualifier"], ["Innohack 2.0", "Winner"],
  ["Equinox 2026", "Winner"], ["Hexathon by GDG-VIT", "Best Freshers"],
];
const TICK = 42;
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
function seeded(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
// A fixed star field on a canvas: mostly 2px dust, a few 4px stars, a handful warm.
function starfield(canvas, n = 260, seed = 7, maxY = 1) {
  const r = seeded(seed), w = canvas.width = canvas.offsetWidth, h = canvas.height = canvas.offsetHeight, c = canvas.getContext("2d");
  for (let i = 0; i < n; i++) {
    const x = Math.round(r() * w / 2) * 2, y = Math.round(r() * h * maxY / 2) * 2, k = r();
    c.fillStyle = k > .97 ? "#FFD37A" : k > .8 ? "#A597CC" : "#6C6190";
    const s = k > .93 ? 4 : 2; c.fillRect(x, y, s, s);
  }
}
