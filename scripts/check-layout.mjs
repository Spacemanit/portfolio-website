// Opens the home page in headless Chromium at a range of real screen sizes and checks that the
// opening keeps its proportions and nothing collides. Phones are measured at the heights they
// show under their browser bars, not their full screen height.
//
//   npm run check:layout                  checks the home page on the running dev server
//   PAGE=/test npm run check:layout       checks another page
//   SHOTS=1 npm run check:layout          also saves a screenshot per size in /tmp/layout-check-shots
//
// It fails (exit 1) when, on any size:
//   - a work title or description wraps onto a second line
//   - two pieces of text overlap, or text overlaps a print
//   - the name, intro or slips run off the screen
//   - text shows smaller than its floor on screen
// and when, across the phone sizes, the name, intro or prints don't keep the same share of the
// screen's width (they may differ by at most SPREAD), which is what the old per-text floors broke.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const BASE = process.env.DEV_URL || 'http://localhost:4321';
const PAGE = process.env.PAGE || '/';
const SHOTS = !!process.env.SHOTS;
const SPREAD = 1.1;
// The smallest each kind of text may show, in CSS px on screen.
const FLOOR = { intro: 14, title: 13, meta: 12, slip: 12, hint: 12 };
const PHONES = [[360, 560], [360, 640], [375, 667], [390, 700], [412, 780], [412, 915], [440, 956]];
const OTHERS = [[768, 1024, true], [1024, 768, true], [1440, 900, false], [1920, 1080, false]];

const port = 9300 + Math.floor(Math.random() * 400);
const profile = `/tmp/layout-check-${port}`;
const chrome = spawn('chromium', ['--headless=new', `--remote-debugging-port=${port}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
// However the run ends, even on a crash, Chromium is stopped and its profile removed, so failed
// runs don't leave browsers holding ports.
process.on('exit', () => {
  chrome.kill('SIGKILL');
  // Chromium can still be writing to its profile for a moment after the kill.
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  } catch {
    // A leftover folder in /tmp does no harm.
  }
});
process.on('uncaughtException', (err) => {
  console.error(err);
  process.exit(1);
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50 && !ws; i++) {
  try {
    const t = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === 'page');
    ws = new WebSocket(t.webSocketDebuggerUrl);
  } catch {
    await sleep(200);
  }
}
if (!ws) {
  console.error('Chromium did not start in time.');
  process.exit(1);
}
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) pending.get(d.id)(d), pending.delete(d.id);
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Runtime.enable');

// Runs in the page. Sizes are on screen, in CSS px.
const measure = () => {
  const root = document.documentElement;
  const s = parseFloat(getComputedStyle(root).getPropertyValue('--opening-scale')) || 1;
  const vw = innerWidth, vh = innerHeight;
  const box = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const fs = (e) => (e ? parseFloat(getComputedStyle(e).fontSize) * s : null);
  const visible = (b) => b.r > 0 && b.l < vw && b.b > 0 && b.t < vh && b.w > 0;
  const q = (sel) => document.querySelector(sel);
  const name = q('.t-name'), role = q('.t-role'), intro = q('.t-intro');
  const slips = [...document.querySelectorAll('.slip')];
  const hint = q('[data-pointer="hint"]');
  const hintShown = hint && getComputedStyle(hint).display !== 'none';
  const items = [];
  const add = (kind, label, e, work) => { if (e) items.push({ kind, label, b: box(e), work }); };
  add('text', 'name', name); add('text', 'role', role); add('text', 'intro', intro);
  slips.forEach((e) => add('text', 'slip ' + e.textContent.trim(), e));
  if (hintShown) add('text', 'hint', hint);
  document.querySelectorAll('.note').forEach((e) => { if (getComputedStyle(e).display !== 'none') add('text', 'arrow note ' + e.textContent.trim(), e); });
  add('print', 'résumé', q('[data-resume-open] [data-card-art]'));
  document.querySelectorAll('.area .head').forEach((e) => add('text', 'heading ' + e.textContent.trim().split('\n')[0], e));
  const lines = [];
  const prints = [];
  document.querySelectorAll('[data-work]').forEach((w) => {
    const art = w.querySelector('[data-card-art]');
    const title = w.querySelector('.title'), meta = w.querySelector('.meta');
    const label = title ? title.textContent.trim() : w.getAttribute('href');
    if (art) { const b = box(art); add('print', 'print ' + label, art); prints.push({ label, h: b.h, visible: visible(b) }); }
    [['title', title], ['meta', meta]].forEach(([k, e]) => {
      if (!e) return;
      add('text', k + ' ' + label, e, label);
      // offsetHeight is before the print's slight turn, which would make a long line look taller.
      const lh = parseFloat(getComputedStyle(e).lineHeight) * s;
      const art = w.querySelector('[data-card-art]');
      lines.push({ k, label, n: Math.round((e.offsetHeight * s) / lh), px: fs(e), visible: visible(box(e)), over: Math.round(e.scrollWidth * s - (art ? art.offsetWidth * s : 0)) });
    });
  });
  const overlaps = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], c = items[j];
    if (a.kind === 'print' && c.kind === 'print' && a.label !== 'résumé' && c.label !== 'résumé') continue;
    // A title and its own description touch by a pixel or two of line box, which isn't a collision.
    if (a.work && a.work === c.work) continue;
    if (!visible(a.b) && !visible(c.b)) continue;
    const x = Math.min(a.b.r, c.b.r) - Math.max(a.b.l, c.b.l), y = Math.min(a.b.b, c.b.b) - Math.max(a.b.t, c.b.t);
    if (x > 1 && y > 1) overlaps.push(`${a.label} / ${c.label} (${Math.round(x)}×${Math.round(y)}px)`);
  }
  const off = items.filter((i) => /^(name|role|intro|slip)/.test(i.label) && (i.b.l < 0 || i.b.r > vw || i.b.t < 0 || i.b.b > vh)).map((i) => i.label);
  const nb = name && box(name);
  // The name is always two lines, one word each.
  const nameLines = name ? Math.round(name.offsetHeight / parseFloat(getComputedStyle(name).lineHeight)) : 0;
  return {
    screen: root.dataset.screen, scale: s, vw, vh,
    name: fs(name), role: fs(role), intro: fs(intro), nameW: nb && nb.w,
    slip: slips[0] ? fs(slips[0]) : null, slipH: slips[0] ? slips[0].offsetHeight * s : null, hint: hintShown ? fs(hint) : null,
    printH: Math.max(...prints.map((p) => p.h)),
    lines, overlaps, off, nameLines,
    gaps: hintShown && slips[0] ? { slipsToHint: Math.round(box(hint).t - box(slips[0]).b) } : null,
  };
};

const results = [];
const problems0 = [];
for (const [w, h, touch = true] of [...PHONES.map((p) => [...p, true]), ...OTHERS]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: touch ? 2 : 1, mobile: touch });
  await send('Emulation.setTouchEmulationEnabled', { enabled: touch });
  await send('Page.navigate', { url: BASE + PAGE });
  // A size change can reload the page in another composition, so this waits until the name has
  // been measured on a settled page.
  let m;
  for (let t = 0; t < 4 && !(m && m.name); t++) {
    await sleep(t ? 3000 : 7000);
    const r = await send('Runtime.evaluate', { expression: `(${measure})()`, returnByValue: true });
    m = r.result?.result?.value;
  }
  if (!m || !m.name) { problems0.push(`${w}×${h}: the page could not be measured`); continue; }
  results.push({ w, h, ...m });
  if (SHOTS) {
    mkdirSync('/tmp/layout-check-shots', { recursive: true });
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`/tmp/layout-check-shots/${w}x${h}.png`, Buffer.from(shot.result.data, 'base64'));
  }
}
// Wait for Chromium to stop before the exit handler removes its profile, or the folder is
// still being written to.
await new Promise((r) => {
  chrome.once('exit', r);
  chrome.kill();
});

const problems = [...problems0];
const f = (n) => (n == null ? '-' : n.toFixed(1));
console.log('size       screen     scale  name  role  intro  slip  hint  print  slipH  slips→hint');
for (const r of results) {
  console.log(`${(r.w + '×' + r.h).padEnd(10)} ${String(r.screen).padEnd(10)} ${r.scale.toFixed(3)}  ${f(r.name).padStart(4)}  ${f(r.role).padStart(4)}  ${f(r.intro).padStart(5)}  ${f(r.slip).padStart(4)}  ${f(r.hint).padStart(4)}  ${f(r.printH).padStart(5)}  ${f(r.slipH).padStart(5)}  ${r.gaps ? r.gaps.slipsToHint : '-'}`);
  const at = `${r.w}×${r.h}`;
  if (process.env.DEBUG) console.log('  caption overhang past print, px:', r.lines.filter((l) => l.over > 0).map((l) => `${l.k} ${l.label} ${l.over}`).join(', ') || 'none');
  r.lines.filter((l) => l.n > 1).forEach((l) => problems.push(`${at}: the ${l.k} of ${l.label} wraps onto ${l.n} lines`));
  r.lines.filter((l) => l.visible && l.px < FLOOR[l.k]).forEach((l) => problems.push(`${at}: the ${l.k} of ${l.label} is ${l.px.toFixed(1)}px, under ${FLOOR[l.k]}px`));
  r.overlaps.forEach((o) => problems.push(`${at}: overlap, ${o}`));
  if (r.nameLines !== 2) problems.push(`${at}: the name takes ${r.nameLines} lines instead of 2`);
  r.off.forEach((o) => problems.push(`${at}: ${o} runs off the screen`));
  for (const k of ['intro', 'slip', 'hint']) if (r[k] != null && r[k] < FLOOR[k]) problems.push(`${at}: the ${k} is ${r[k].toFixed(1)}px, under ${FLOOR[k]}px`);
}
const phones = results.filter((r) => r.screen === 'phone');
for (const k of ['name', 'intro', 'printH']) {
  const shares = phones.map((r) => r[k] / r.vw).filter((v) => v > 0);
  if (shares.length < 2) continue;
  const spread = Math.max(...shares) / Math.min(...shares);
  console.log(`phones: ${k} spread across widths ${spread.toFixed(2)}`);
  if (spread > SPREAD) problems.push(`phones: the ${k} takes ${((spread - 1) * 100).toFixed(0)}% more of the screen's width on some phones than others (allowed ${((SPREAD - 1) * 100).toFixed(0)}%)`);
}
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  problems.forEach((p) => console.log('  ' + p));
  process.exit(1);
}
console.log('\nNo problems.');
process.exit(0);
