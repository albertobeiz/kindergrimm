const { chromium, webkit } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');

async function routeStudio(page) {
  await page.route('http://drawai.invalid/**', (r) => {
    const u = new URL(r.request().url());
    let file = path.join(root, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!path.extname(file)) file += '.html';
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return r.fulfill({ status: 404 });
    return r.fulfill({ path: file });
  });
}

// A Mac lends its graphics card. Anywhere else 3D is drawn in software, which is slow.
const gpu =
  process.platform === 'darwin'
    ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

async function session(run, hasTouch) {
  const browser = await (process.argv.includes('--webkit')
    ? webkit.launch()
    : chromium.launch({ args: gpu }));
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 580 }, hasTouch });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e);
      console.error(e.stack);
    });
    // A shader that does not compile only says so here.
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      errors.push(new Error(m.text()));
      console.error(m.text());
    });
    await routeStudio(page);
    page.setDefaultTimeout(25000);
    await run(page, process.env.DRAWAI_URL || 'http://drawai.invalid/');
    if (errors.length) throw errors[0];
  } finally {
    await browser.close();
  }
}
module.exports = session;
