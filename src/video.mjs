// PNG / MP4 / GIF export by driving the HTML player frame by frame (deterministic seek).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { renderHtml } from './html.mjs';

async function vdLoadBrowserLib() {
  const names = ['playwright', 'playwright-core', 'puppeteer', 'puppeteer-core'];
  const tryImport = async (n, from) => {
    try {
      if (from) return await import(pathToFileURL(createRequire(path.join(from, 'x.js')).resolve(n)).href);
      return await import(n);
    } catch { return null; }
  };
  const roots = [null, process.cwd()];
  try { const g = spawnSync('npm', ['root', '-g'], { encoding: 'utf8' }); if (g.stdout) roots.push(g.stdout.trim()); } catch { /* ignore */ }
  if (process.env.NODE_PATH) roots.push(...process.env.NODE_PATH.split(path.delimiter));
  for (const r of roots) for (const n of names) {
    const m = await tryImport(n, r);
    if (m) return { lib: m.default && (m.default.chromium || m.default.launch) ? m.default : m, name: n };
  }
  throw new Error('video export needs playwright or puppeteer: run "npm i -D playwright" (and "npx playwright install chromium"), or set CHROME_PATH to a Chrome binary and install puppeteer-core');
}

async function vdLaunch() {
  const { lib, name } = await vdLoadBrowserLib();
  const exe = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
  if (name.startsWith('playwright')) {
    let browser;
    try { browser = await lib.chromium.launch(); }
    catch (e) { if (!exe) throw e; browser = await lib.chromium.launch({ executablePath: exe }); }
    return { browser, newPage: async (w, h) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); return ctx.newPage(); } };
  }
  const browser = await lib.launch({ headless: 'new', executablePath: exe, args: ['--no-sandbox'] });
  return { browser, newPage: async (w, h) => { const p = await browser.newPage(); await p.setViewport({ width: w, height: h }); return p; } };
}

export async function renderMedia(input, out, opts = {}) {
  const ext = path.extname(out).toLowerCase();
  if (!['.png', '.mp4', '.gif', '.webm'].includes(ext)) throw new Error('output must end in .png, .mp4, .gif or .webm');
  if (ext !== '.png' && spawnSync('ffmpeg', ['-version']).error) throw new Error('ffmpeg is needed for mp4/gif/webm output (install it, or export a .png)');
  const vertical = !!opts.vertical;
  const [W, H] = opts.size ? opts.size.split('x').map(Number) : vertical ? [1080, 1920] : [1280, 720];
  const fps = opts.fps || (ext === '.gif' ? 12 : 30);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archmotion-'));
  const htmlPath = path.join(tmp, 'index.html');
  fs.writeFileSync(htmlPath, renderHtml(input, { theme: opts.theme, accent: opts.accent }));
  const { browser, newPage } = await vdLaunch();
  try {
    const page = await newPage(W, H);
    const q = `?chrome=0&fx=0&autoplay=0${vertical ? '&stage=vertical' : ''}`;
    await page.goto(pathToFileURL(htmlPath).href + q);
    await page.waitForFunction(() => window.archmotion);
    const n = await page.evaluate(() => window.archmotion.scenes());
    const scenes = opts.all ? [...Array(n).keys()] : [Math.min(opts.scene || 0, n - 1)];
    if (ext === '.png') {
      const dur = await page.evaluate((i) => window.archmotion.duration(i), scenes[0]);
      const at = opts.at != null ? opts.at * 1000 : Math.max(0, dur - 900);
      await page.evaluate(([i, t]) => window.archmotion.seek(i, t), [scenes[0], at]);
      await page.screenshot({ path: out });
      return out;
    }
    let k = 0;
    for (const s of scenes) {
      const dur = await page.evaluate((i) => window.archmotion.duration(i), s);
      const frames = Math.ceil((dur / 1000) * fps);
      for (let f = 0; f < frames; f++) {
        await page.evaluate(([i, t]) => window.archmotion.seek(i, t), [s, (f / fps) * 1000]);
        await page.screenshot({ path: path.join(tmp, `f${String(k++).padStart(6, '0')}.png`) });
      }
    }
    const input_ = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(tmp, 'f%06d.png')];
    let args;
    if (ext === '.gif') args = [...input_, '-vf', `scale=${Math.min(W, 720)}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, out];
    else if (ext === '.webm') args = [...input_, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '32', out];
    else args = [...input_, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out];
    const r = spawnSync('ffmpeg', args, { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('ffmpeg failed: ' + r.stderr);
    return out;
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
