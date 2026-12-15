const fs = require('node:fs');
const path = require('node:path');
const session = require('./local.cjs');
session(async (page, url) => {
  await page.route(url, (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: `<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script><script src="src/sketch.js"></script>
    <script src="src/pencil.js"></script><script src="src/faces.js"></script>
    <script src="src/life.js"></script>
    <script src="src/oddities.js"></script>
    <script src="src/characters.js"></script><style>body{margin:0}canvas{display:block}</style>`,
    }),
  );
  await page.goto(url);
  for (const dim of ['2d', '3d']) {
    if (process.argv.includes('--3d') && dim !== '3d') continue;
    if (process.argv.includes('--2d') && dim !== '2d') continue;
    const portraits = await page.evaluate(async (dim) => {
      const { species, recipe } = await import('./src/models.js');
      const engine = await import(dim === '2d' ? './src/draw.js' : './src/sculpt.js');
      const canvas = document.createElement('canvas');
      document.body.append(canvas);
      const stage = engine.create(canvas);
      const size = 192;
      stage.size(size * 5, size * 2, 1);
      const slots = Object.keys(species).map((id, i) => {
        const model = recipe(dim, id);
        return {
          model,
          actor: stage.build(model, false),
          x: ((i % 5) + 0.5) * size,
          y: (Math.floor(i / 5) + 0.5) * size,
          w: size,
          h: size,
          lookX: 0.12,
          lookY: 0,
          phase: 0,
          scale: dim === '2d' ? 0.87 : 0.92,
          thumb: true,
        };
      });
      stage.draw(slots, 0, 0.06, 0.12);
      const out = document.createElement('canvas');
      out.width = out.height = size;
      const ctx = out.getContext('2d');
      return slots.map(({ model, x, y }) => {
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(canvas, size / 2 - x, size / 2 - y);
        return [model.id, out.toDataURL('image/webp', 0.94).split(',')[1]];
      });
    }, dim);
    for (const [id, data] of portraits)
      fs.writeFileSync(
        path.join(__dirname, '../assets/' + dim + '-' + id + '.webp'),
        Buffer.from(data, 'base64'),
      );
    console.log(dim, portraits.length);
  }
  if (process.env.SHEET)
    await page.screenshot({ path: process.env.SHEET, clip: { x: 0, y: 0, width: 960, height: 768 } });
});
