import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const webDir = resolve(__dirname, '..');
const outRoot = join(webDir, 'public', 'theme-previews');

const PALETTES = ['Daylight', 'Midnight', 'Peach', 'Matcha'];
const TEMPLATES = [
  { name: 'ShopWave', count: 12 },
  { name: 'InstaVibe', count: 12 },
  { name: 'MarketLite', count: 5 },
  { name: 'Fitness', count: 4 },
  { name: 'Food', count: 4 },
  { name: 'Banking', count: 4 },
  { name: 'Social', count: 3 },
];

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowser() {
  const found = CHROME_CANDIDATES.find((p) => existsSync(p));
  if (!found) throw new Error('Could not find Chrome or Edge executable.');
  return found;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHttp(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve: res, reject: rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function isReachable(url) {
  try {
    const res = await fetch(url);
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  const browserPath = findBrowser();
  const cdpPort = 9229;
  const userDataDir = join(tmpdir(), `theme-capture-${Date.now()}`);
  mkdirSync(userDataDir, { recursive: true });

  let baseUrl = 'http://localhost:5173';
  let viteProc;
  if (await isReachable(baseUrl)) {
    console.log('Using running Vite dev server at', baseUrl);
  } else {
    const vitePort = 4179;
    baseUrl = `http://127.0.0.1:${vitePort}`;
    const viteBin = [
      join(webDir, 'node_modules', 'vite', 'bin', 'vite.js'),
      resolve(webDir, '..', 'node_modules', 'vite', 'bin', 'vite.js'),
    ].find((p) => existsSync(p));
    if (!viteBin) throw new Error('Could not find vite.js binary.');

    console.log('Starting Vite dev server...');
    viteProc = spawn(
      process.execPath,
      [viteBin, '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'],
      { cwd: webDir, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    viteProc.stderr.on('data', (d) => process.stderr.write(d));
    await waitForHttp(`${baseUrl}/`);
  }

  let chromeProc;
  let ws;
  try {
    console.log('Launching headless browser:', browserPath);

    chromeProc = spawn(
      browserPath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${userDataDir}`,
        '--window-size=375,750',
        `${baseUrl}/?themeCapture=1`,
      ],
      { stdio: 'ignore' },
    );

    const targetsRes = await waitForHttp(`http://127.0.0.1:${cdpPort}/json/list`);
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === 'page') ?? targets[0];
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error('Could not find CDP page target.');
    }

    ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', rej, { once: true });
    });

    const cdp = new CdpClient(ws);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 375,
      height: 750,
      deviceScaleFactor: 1,
      mobile: true,
    });

    // Wait for __setCaptureTarget to mount
    for (let attempt = 0; attempt < 40; attempt++) {
      const check = await cdp.send('Runtime.evaluate', {
        expression: 'typeof window.__setCaptureTarget === "function"',
        returnByValue: true,
      });
      if (check.result?.value) break;
      await sleep(150);
    }

    let total = 0;
    for (const tpl of TEMPLATES) {
      for (const palette of PALETTES) {
        const dir = join(outRoot, tpl.name, palette);
        mkdirSync(dir, { recursive: true });

        for (let i = 0; i < tpl.count; i++) {
          const evalRes = await cdp.send('Runtime.evaluate', {
            expression: `new Promise((resolve) => {
              window.__setCaptureTarget(${JSON.stringify(tpl.name)}, ${JSON.stringify(palette)}, ${i});
              requestAnimationFrame(() => requestAnimationFrame(() => {
                const el = document.getElementById('capture-root');
                resolve(el ? el.getAttribute('data-screen-id') : '');
              }));
            })`,
            awaitPromise: true,
            returnByValue: true,
          });
          const screenId = evalRes.result?.value;
          if (!screenId) {
            throw new Error(`Missing #capture-root for ${tpl.name}/${palette}/${i}`);
          }

          const shot = await cdp.send('Page.captureScreenshot', {
            format: 'webp',
            quality: 84,
            clip: { x: 0, y: 0, width: 375, height: 750, scale: 1 },
          });

          const outFile = join(dir, `${screenId}.webp`);
          writeFileSync(outFile, Buffer.from(shot.data, 'base64'));
          total++;
        }
      }
      console.log(`Captured ${tpl.name} (${tpl.count * PALETTES.length} screens)`);
    }

    console.log(`Done! Generated ${total} WebP previews in ${outRoot}`);
  } finally {
    try { ws?.close(); } catch {}
    try { chromeProc?.kill(); } catch {}
    try { viteProc?.kill(); } catch {}
    try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
