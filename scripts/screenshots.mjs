// Takes README screenshots with headless Edge over the DevTools protocol.
// Usage: node scripts/screenshots.mjs http://localhost:5179   (dev or preview server running)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:5179';
const edge = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const port = 9333;
const profile = join(tmpdir(), 'case-desk-shots');
rmSync(profile, { recursive: true, force: true });
mkdirSync('docs', { recursive: true });

const shots = [
  { file: 'dashboard', hash: '#/', w: 1440, h: 900 },
  { file: 'cases', hash: '#/cases', w: 1440, h: 900 },
  { file: 'case', hash: 'CASE', w: 1440, h: 760 },
  { file: 'hearings', hash: '#/hearings', w: 1440, h: 900 },
  { file: 'letter', hash: '#/letters', w: 1440, h: 900 },
  { file: 'report', hash: '#/reports', w: 1440, h: 1000 },
  { file: 'mobile', hash: '#/', w: 390, h: 844, mobile: true },
];

const proc = spawn(edge, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let target;
for (let i = 0; i < 40 && !target; i++) {
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { await sleep(250); }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send('Page.enable');
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
await send('Page.navigate', { url: base + '/#/' });
for (let i = 0; i < 60; i++) { if (await evaluate("!!document.querySelector('.stats')")) break; await sleep(250); }

for (const s of shots) {
  await send('Emulation.setDeviceMetricsOverride', { width: s.w, height: s.h, deviceScaleFactor: s.mobile ? 2 : 1, mobile: !!s.mobile });
  let hash = s.hash;
  if (hash === 'CASE') {
    // a case with a hearing history and an overdue hearing looks most useful
    hash = await evaluate(`(async () => { const r = indexedDB.open('case-desk'); const db = await new Promise(ok => r.onsuccess = () => ok(r.result));
      const all = (store) => new Promise(ok => { const q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => ok(q.result); });
      const hs = await all('hearings'); const count = {}; hs.forEach(h => count[h.caseId] = (count[h.caseId] || 0) + 1);
      const today = new Date().toISOString().slice(0, 10);
      const late = hs.find(h => h.status === 'Scheduled' && h.date < today && count[h.caseId] >= 2);
      const id = late ? late.caseId : Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      return '#/cases/' + id; })()`);
  }
  await evaluate(`location.hash = '${hash}'`);
  await sleep(900);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`docs/${s.file}.png`, Buffer.from(shot.result.data, 'base64'));
  console.log('saved docs/' + s.file + '.png');
}
ws.close();
proc.kill();
