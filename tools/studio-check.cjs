const assert = require('node:assert/strict');
const local = require('./local.cjs');

async function checkCharacters(p) {
  const counts = await p.evaluate(async () => {
    const { recipe, species } = await import('./src/models.js');
    const { deck, choices } = Characters;
    const variant = (model, key) => choices[key][model.rolls[key] % choices[key].length];
    const deal = deck(73);
    const sheet = Array.from({ length: 28 }, (_, i) => deal(i));
    const repeated = deck(73);
    for (const [i, model] of sheet.entries()) {
      if (JSON.stringify(model) !== JSON.stringify(repeated(i))) throw new Error('Unstable seed');
    }
    for (const id of species) {
      const eyes = new Set();
      for (let seed = 0; seed < 64; seed++) {
        const flat = recipe('2d', id, seed),
          felt = recipe('3d', id, seed);
        if (flat.id !== id || felt.id !== id || flat.rolls.nature !== felt.rolls.nature)
          throw new Error('Unpaired species ' + id);
        if (JSON.stringify(flat) !== JSON.stringify(recipe('2d', id, seed)))
          throw new Error('Unstable recipe');
        if (!Characters.bodies[flat.bodyId]) throw new Error('Invalid body');
        for (const key of Object.keys(flat.rolls))
          if (!variant(flat, key)) throw new Error('Invalid ' + id + ' ' + key);
        if (['bunny', 'bear', 'cat'].includes(id) && variant(flat, 'extras') !== id)
          throw new Error('Lost ears');
        eyes.add(variant(flat, 'eyes'));
      }
      if (eyes.size < 4) throw new Error('Too few eyes ' + id);
    }
    const rare = new Set();
    let count = 0;
    for (let i = 0; i < 2000; i++) {
      const model = Characters.recipe('fluff', i);
      const kind = Life.rare(model.rolls.extras);
      if (!kind) continue;
      count++;
      if (rare.has(kind)) continue;
      rare.add(kind);
      const actor = Characters.build(model, 150);
      if (actor.a.rarity !== kind) throw new Error('Missing rare feature');
      const c = Pencil.sheet(260);
      const paint = (time) => {
        c.clearRect(0, 0, 260, 260);
        c.save();
        c.translate(130, 210);
        Characters.paint(c, actor, { x: 0.52, y: 0.2, stretch: 0, blink: 0, t: time });
        c.restore();
        return c.canvas.toDataURL();
      };
      if (paint(0) === paint(0.5)) throw new Error('Static portrait');
      Characters.dispose(actor);
    }
    const crown = Characters.build(Characters.recipe('fluff'), 180);
    const c = Pencil.sheet(230);
    const trace = (t) => {
      c.clearRect(0, 0, 230, 230);
      c.save();
      c.translate(115, 115);
      Pencil.strokes(c, crown.a, t, 0);
      c.restore();
      return c.canvas.toDataURL();
    };
    if (trace(0) !== trace(0.06) || trace(0) === trace(0.13) || trace(0) !== trace(16))
      throw new Error('Unstable redraw timing');
    const shadowCentre = (lx) => {
      c.clearRect(0, 0, 230, 230);
      c.save();
      c.translate(115, 115);
      Characters.shadow(c, crown, lx, -0.4, 0.85);
      c.restore();
      const image = c.getImageData(0, 0, 230, 230).data;
      let total = 0,
        moment = 0;
      for (let j = 3; j < image.length; j += 4) {
        total += image[j];
        moment += image[j] * ((j >> 2) % 230);
      }
      return moment / total;
    };
    if (!(shadowCentre(1) < 105 && shadowCentre(-1) > 125)) throw new Error('Shadow did not follow light');
    Characters.dispose(crown);
    return {
      count,
      rare: rare.size,
      temperaments: new Set(sheet.map((m) => variant(m, 'nature'))).size,
      colors: new Set(sheet.map((m) => variant(m, 'color'))).size,
      bodies: new Set(sheet.map((m) => m.id)).size,
      eyes: new Set(sheet.map((m) => variant(m, 'eyes'))).size,
      outfits: new Set(sheet.filter((m) => m.id === 'biped').map((m) => variant(m, 'outfit'))).size,
    };
  });
  assert.equal(counts.bodies, 3);
  assert.equal(counts.temperaments, 5);
  assert.equal(counts.rare, 3);
  assert.ok(counts.count > 25 && counts.count < 95);
  assert.equal(counts.colors, 16);
  assert.equal(counts.eyes, 28);
  assert.ok(counts.outfits >= 9);
}

async function checkSculptures(p) {
  const count = await p.evaluate(async () => {
    const { recipe, species } = await import('./src/models.js');
    const { design } = await import('./src/felt/patterns.js');
    const { build } = await import('./src/felt/doll.js');
    const { materials } = await import('./src/felt/cloth.js');
    const mats = materials();
    const seen = new Set();
    for (const [index, id] of species.entries()) {
      const model = recipe('3d', id, index * 31477);
      const doll = build(model, mats, true);
      if (JSON.stringify(model) !== JSON.stringify(recipe('3d', id, index * 31477)))
        throw new Error('Seed changed');
      seen.add(design(model).id);
      const rest = doll.head.rotation.y;
      doll.pose(1, 0.04, 0.8, 0.42, 0.3, 0.11);
      if (!Number.isFinite(doll.bounds.h + doll.bounds.w) || doll.head.rotation.y === rest)
        throw new Error('Invalid 3D pose ' + id);
      doll.group.traverse((o) => {
        if (!o.isMesh) return;
        if (!Object.values(o.geometry.attributes).every((v) => v.array.every(Number.isFinite)))
          throw new Error('Invalid 3D geometry ' + id);
        o.geometry.dispose();
      });
    }
    const { foot, ripple, react } = await import('./src/felt/movement.js');
    for (let i = 0; i < 100; i++) {
      const left = foot(i / 100, -1, 1),
        right = foot(i / 100, 1, 1);
      if (Math.min(left.lift, right.lift) > 1e-6) throw new Error('Unplanted feet');
    }
    const life = Life.create('curious');
    if (!(react(life, 0.43).lift > 0 && ripple(life, 0.43, 6, 0).lift === undefined))
      throw new Error('Missing travelling reply');
    return seen.size;
  });
  assert.equal(count, 10);
}

local(async (p, origin) => {
  const url = process.env.DRAWAI_URL || origin;
  p.setDefaultTimeout(25000);
  const failed = [];
  p.on('response', (r) => {
    if (r.status() >= 400) failed.push(r.url());
  });
  const ready = async (dim) => {
    await p.waitForFunction((dim) => document.body.dataset.dimension === dim, dim);
    await p.waitForSelector('#surface canvas');
    assert.ok(await p.isHidden('#feedback'));
    assert.equal(await p.getAttribute('[data-dim][aria-current]', 'data-dim'), dim);
    assert.deepEqual(
      await p.locator('button,a').evaluateAll((all) => all.map((n) => n.id || n.dataset.dim || n.className)),
      ['brand', '2d', '3d', 'expand'],
    );
    assert.ok(
      await p.evaluate(() => {
        const page = document.documentElement;
        const canvas = document.querySelector('canvas').getBoundingClientRect();
        const header = document.querySelector('header').getBoundingClientRect();
        return (
          page.scrollWidth <= innerWidth &&
          page.scrollHeight <= innerHeight &&
          Math.abs(canvas.top - header.bottom) < 1 &&
          Math.abs(canvas.bottom - innerHeight) < 1 &&
          canvas.width === innerWidth
        );
      }),
      'The grid fills the page below the header',
    );
  };
  await p.goto(url);
  await ready('2d');
  await checkCharacters(p);
  await p.locator('#surface canvas').click({ position: { x: 120, y: 65 } });
  await p.keyboard.press('r');
  await ready('2d');
  await p.tap('[data-dim="3d"]');
  await p.waitForURL('**/#3d');
  await ready('3d');
  await checkSculptures(p);
  await p.locator('#surface canvas').click({ position: { x: 120, y: 65 } });
  assert.ok(p.url().endsWith('#3d'));
  await p.click('#expand');
  assert.ok(await p.evaluate(() => document.querySelector('canvas').getBoundingClientRect().height === innerHeight));
  await p.keyboard.press('Escape');
  for (const [width, height] of [
    [320, 568],
    [667, 375],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await ready('3d');
  }
  // Links from before the grids became the whole site.
  for (const [hash, dim] of [
    ['#2d/miradas', '2d'],
    ['#3d/express', '3d'],
    ['#2d/glances', '2d'],
  ]) {
    await p.goto(url + hash);
    await ready(dim);
  }
  assert.deepEqual(failed, []);
  console.log('DrawAI studio OK', url);
});
