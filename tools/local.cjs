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

async function session(run) {
  const apple = process.argv.includes('--webkit');
  const browser = await (apple ? webkit : chromium).launch(
    apple ? {} : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  );
  try {
    const page = await browser.newPage({ viewport: { width: 1380, height: 840 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e);
      console.error(e.stack);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text());
    });
    await routeStudio(page);
    await run(page, 'http://drawai.invalid/', errors);
    if (errors.length) throw errors[0];
  } finally {
    await browser.close();
  }
}
module.exports = session;
module.exports.routeStudio = routeStudio;
