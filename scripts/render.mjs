// Run inside a recap folder (or set TRAVEL_RECAP_DIR):
// node render.mjs 2026                    full video -> out/trip-2026.mp4
// node render.mjs 2026 --stills 1,5.5,9   test frames -> out/still-<t>.jpg
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, rename, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const WORK = resolve(process.env.TRAVEL_RECAP_DIR ?? process.cwd());
if (!existsSync(join(WORK, 'places.js'))) throw new Error(`${WORK} is not a recap folder. cd into one, or make one with setup.sh`);
const ENGINE = import.meta.dirname, OUT = join(WORK, 'out'), FPS = 60, WORKERS = 4;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.geojson': 'application/json', '.jpg': 'image/jpeg' };
const TRIP = process.argv[2];
if (!/^[\w-]+$/.test(TRIP ?? '') || !existsSync(join(WORK, 'trips', `${TRIP}.js`))) throw new Error('usage: node render.mjs <trip in trips/> [--stills <seconds,...>]');
const VIDEO = `trip-${TRIP}.mp4`;
const stills = process.argv.includes('--stills') ? process.argv[process.argv.indexOf('--stills') + 1].split(',').map(Number) : null;
const FRAMES = join(OUT, `frames-${process.pid}`), PART = join(OUT, `part-${process.pid}.mp4`); // per run, so two renders never share files
const frameFile = (i) => join(FRAMES, `${String(i).padStart(5, '0')}.jpg`);

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  try {
    if (req.method === 'POST') {
      const chunks = []; for await (const c of req) chunks.push(c);
      const n = decodeURIComponent(pathname.slice(1));
      await writeFile(stills ? join(OUT, `still-${n}.jpg`) : frameFile(Number(n)), Buffer.concat(chunks));
      return res.end();
    }
    const root = /^\/(places\.js|trips\/|assets\/)/.test(pathname) ? WORK : ENGINE;
    const body = await readFile(join(root, normalize(pathname === '/' ? '/index.html' : pathname)));
    res.writeHead(200, { 'content-type': TYPES[extname(pathname)] ?? 'text/html' }); res.end(body);
  } catch (e) { res.writeHead(404); res.end(String(e)); }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const url = `http://127.0.0.1:${server.address().port}/?render&trip=${TRIP}`;
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function open() {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  page.on('pageerror', (e) => { console.error('page error:', e.message); process.exitCode = 1; });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.error('console:', m.text()));
  await page.goto(url);
  return { page, info: await page.evaluate(() => window.ready) };
}
const shoot = (page, name, t) => page.evaluate(async ([n, s]) => { const r = await fetch('/' + n, { method: 'POST', body: await window.frame(s) }); if (!r.ok) throw new Error('save failed'); }, [String(name), t]);

try {
  const first = await open();
  const { duration, miles, flights, holds } = first.info;
  console.log(`${duration.toFixed(1)} s, ${flights} flights, ${Math.round(miles)} miles`);
  // A jump between neighboring frames means two legs do not join up. Limits are fractions of the view.
  const jump = await first.page.evaluate((end) => {
    let worst = { move: 0, zoom: 0 }, prev = window.pose(0);
    for (let t = 1 / 60; t < end; t += 1 / 60) {
      const p = window.pose(t), move = p.target.distanceTo(prev.target) / p.d, zoom = Math.abs(Math.log(p.d / prev.d));
      if (move > worst.move) worst = { ...worst, move, moveAt: t };
      if (zoom > worst.zoom) worst = { ...worst, zoom, zoomAt: t };
      prev = p;
    }
    return worst;
  }, duration);
  console.log('fastest camera step', JSON.stringify(jump, (k, v) => (typeof v === 'number' ? Number(v.toFixed(3)) : v)));
  if (jump.move > 0.08 || jump.zoom > 0.12) throw new Error('camera jumps between frames');
  if (stills) {
    if (!stills.length || stills.some(Number.isNaN)) throw new Error('--stills needs times in seconds');
    for (const t of stills) await shoot(first.page, t, t);
    await writeFile(join(OUT, 'timeline.json'), JSON.stringify(holds, null, 1));
  } else {
    await mkdir(FRAMES);
    const total = Math.round(duration * FPS), started = Date.now();
    let next = 0, done = 0;
    const pages = [first, ...(await Promise.all(Array.from({ length: WORKERS - 1 }, open)))];
    await Promise.all(pages.map(async ({ page }) => {
      while (next < total) {
        const i = next++;
        // Many apps use the first frame as the thumbnail, so that one frame is the closing card.
        await shoot(page, i, i ? i / FPS : duration - 1);
        if (++done % 600 === 0) console.log(`${done}/${total} frames, ${((Date.now() - started) / 1000).toFixed(0)} s`);
      }
    }));
    await new Promise((ok, no) => spawn('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', join(FRAMES, '%05d.jpg'), '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:a', 'aac', '-movflags', '+faststart', PART].map(String), { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : ok())));
    await rename(PART, join(OUT, VIDEO));
    console.log(`wrote out/${VIDEO} in ${((Date.now() - started) / 1000).toFixed(0)} s`);
  }
} catch (e) { console.error(e); process.exitCode = 1; }
await rm(FRAMES, { recursive: true, force: true }); await rm(PART, { force: true });
// Chrome's crash reporter can hold its output pipe open after Chrome quits, which leaves close() waiting forever.
await Promise.race([browser.close(), new Promise((ok) => setTimeout(ok, 3000))]);
process.exit();
