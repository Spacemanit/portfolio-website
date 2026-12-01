// Drives a page in headless Chrome with a script of mouse steps and reports console errors.
// STEPS is JSON: [["move",x,y],["down",x,y],["up",x,y],["wait",ms],["shot","name"],["eval","expr"]]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const port = 9600 + Math.floor(Math.random() * 300);
const chrome = spawn('chromium', ['--headless=new', `--remote-debugging-port=${port}`, '--use-gl=angle', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', `--window-size=${process.env.SIZE || '1440,900'}`, `--user-data-dir=/tmp/drive-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) { try { const t = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === 'page'); ws = new WebSocket(t.webSocketDebuggerUrl); break; } catch { await sleep(200); } }
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } else if (d.method === 'Runtime.consoleAPICalled' && ['error','warning'].includes(d.params.type)) console.log('console.' + d.params.type, d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); else if (d.method === 'Runtime.exceptionThrown') console.log('EXCEPTION', JSON.stringify(d.params.exceptionDetails).slice(0, 600)); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Page.enable');
await send('Page.navigate', { url: process.env.PAGE });
await sleep(Number(process.env.WAIT || 8000));
mkdirSync('scratch/drive', { recursive: true });
const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' || type === 'mouseMoved' ? 0 : 1, clickCount: 1, ...extra });
for (const [op, a, b] of JSON.parse(process.env.STEPS)) {
  if (op === 'move') await mouse('mouseMoved', a, b, { button: 'none' });
  else if (op === 'drag') await mouse('mouseMoved', a, b, { button: 'left', buttons: 1 });
  else if (op === 'down') await mouse('mousePressed', a, b);
  else if (op === 'up') await mouse('mouseReleased', a, b);
  else if (op === 'wait') await sleep(a);
  else if (op === 'shot') { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`scratch/drive/${a}.png`, Buffer.from(r.result.data, 'base64')); }
  else if (op === 'eval') { const r = await send('Runtime.evaluate', { expression: a, returnByValue: true, awaitPromise: true }); console.log(a.slice(0, 60), '=>', JSON.stringify(r.result?.result?.value)); }
}
chrome.kill(); process.exit(0);
