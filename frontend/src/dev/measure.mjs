// Task 033: headless fps measurement over the Chrome DevTools Protocol (no extra deps).
// Usage: node src/dev/measure.mjs "<url>" [cpuThrottle=1] [quality=high|low] [seconds=12] [width] [height]
// Needs Chrome launched with --remote-debugging-port=9333 (see docs/RENDIMENT.md).
const [url, cpu = '1', quality = 'high', seconds = '12', width = '1280', height = '720'] = process.argv.slice(2);
const target = await (await fetch(`http://127.0.0.1:9333/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const waiting = new Map();
ws.addEventListener('close', () => { console.error('ws closed'); process.exit(2); });
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async expression => { const m = await Promise.race([send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }), sleep(5000).then(() => ({ timeout: true }))]); if (m.timeout) console.error('evaluate timeout'); return m.result?.result?.value; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Emulation.setDeviceMetricsOverride', { width: +width, height: +height, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setCPUThrottlingRate', { rate: +cpu });
await send('Page.navigate', { url });
await sleep(5000);
if (quality === 'low') { await evaluate(`document.querySelector('[data-action="quality"],.quality,button[aria-label*="ualitat"]')?.click(); !!document.querySelector('[data-action="quality"],.quality,button[aria-label*="ualitat"]')`); await sleep(2000); }
const gpu = await evaluate(`(() => { const gl = document.createElement('canvas').getContext('webgl2'); const ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })()`);
const samples = [];
for (let i = 0; i < +seconds; i++) { await sleep(1000); samples.push(await evaluate('window.__perf')); }
const ok = samples.filter(Boolean); const avg = k => ok.reduce((a, s) => a + s[k], 0) / ok.length;
console.log(JSON.stringify({ gpu, url, cpu, quality, fps: avg('fps').toFixed(1), p5: ok.at(-1).p5.toFixed(1), calls: Math.round(avg('calls')), tri: Math.round(avg('triangles')),
  logicMs: avg('logicMs').toFixed(2), logicMaxMs: Math.max(...ok.map(s => s.logicMaxMs)).toFixed(1), uiPerSec: avg('uiCallsPerSec').toFixed(2), uiMsPerSec: avg('uiMsPerSec').toFixed(2), agents: ok.at(-1).agents, buildings: ok.at(-1).buildings }));
await fetch(`http://127.0.0.1:9333/json/close/${target.id}`);
process.exit(0);
