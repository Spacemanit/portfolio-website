// Opens / in headless Chrome and prints console errors and which still hooks exist.
import { spawn } from 'node:child_process';
const BASE = process.env.DEV_URL || 'http://localhost:4399';
const port = 9100 + Math.floor(Math.random() * 500);
const gpu = process.env.NOGPU ? [] : ['--use-gl=angle', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'];
const chrome = spawn('chromium', ['--headless=new', `--remote-debugging-port=${port}`, ...gpu, '--window-size=1920,1080', `--user-data-dir=/tmp/probe-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) { try { const t = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === 'page'); ws = new WebSocket(t.webSocketDebuggerUrl); break; } catch { await sleep(200); } }
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } else if (d.method === 'Runtime.consoleAPICalled' && ['error','warning'].includes(d.params.type)) console.log('console.' + d.params.type, d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); else if (d.method === 'Runtime.exceptionThrown') console.log('exception', JSON.stringify(d.params.exceptionDetails).slice(0, 500)); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Page.enable');
await send('Page.navigate', { url: process.env.PAGE || `${BASE}/` });
await sleep(Number(process.env.WAIT || 15000));
const r = await send('Runtime.evaluate', { expression: process.env.EXPR || 'JSON.stringify(Object.keys(window.deskStills||{}))', returnByValue: true });
console.log(JSON.stringify(r.result?.result?.value));
chrome.kill(); process.exit(0);
