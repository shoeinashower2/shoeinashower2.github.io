// usage: node render.js stills 1.0,5.5 outdir   |   node render.js frames <from> <to> outdir
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = __dirname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };
async function open() {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('console', m => { if (!/GPU stall|ReadPixels/.test(m.text())) console.log('[page]', m.text().slice(0, 600)); });
  page.on('pageerror', e => console.log('[error]', e.message));
  await page.route('http://reel.local/**', r => { const p = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!p.startsWith(root) || !fs.existsSync(p)) return r.fulfill({ status: 404, body: 'missing' });
    r.fulfill({ body: fs.readFileSync(p), contentType: TYPES[path.extname(p)] || 'application/octet-stream' }); });
  await page.goto('http://reel.local/src/index.html');
  await page.waitForFunction('window.ready===true', null, { timeout: 180000 });
  return { browser, page };
}
const grab = (page, t, f, type, q) => page.evaluate(([t, f, type, q]) => { const info = window.renderFrame(t, f); return { info, url: document.getElementById('out').toDataURL(type, q) }; }, [t, f, type, q]);
(async () => {
  const [mode, ...a] = process.argv.slice(2);
  const { browser, page } = await open();
  if (mode === 'stills') {
    const dir = a[1]; fs.mkdirSync(dir, { recursive: true });
    for (const t of a[0].split(',').map(Number)) { const t0 = Date.now(); const { info, url } = await grab(page, t, Math.round(t * 30), 'image/png');
      fs.writeFileSync(path.join(dir, `t${t.toFixed(2).padStart(5, '0')}.png`), Buffer.from(url.split(',')[1], 'base64')); console.log('t', t, 'shot', info.shot, Date.now() - t0, 'ms'); }
  } else {
    const [from, to] = a.map(Number), dir = a[2]; fs.mkdirSync(dir, { recursive: true });
    const log = fs.createWriteStream(path.join(dir, `boxes_${from}.jsonl`));
    for (let f = from; f < to; f++) { const file = path.join(dir, `f${String(f).padStart(5, '0')}.jpg`); if (fs.existsSync(file)) continue;
      const { info, url } = await grab(page, f / 30, f, 'image/jpeg', .95); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); log.write(JSON.stringify({ f, ...info }) + '\n'); }
    log.end();
  }
  await browser.close();
})();
