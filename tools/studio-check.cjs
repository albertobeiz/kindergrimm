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
    for (const id of Object.keys(species)) {
      const eyes = new Set();
      for (const seed of [undefined, ...Array.from({ length: 64 }, (_, i) => i)]) {
        const flat = recipe('2d', id, seed),
          felt = recipe('3d', id, seed);
        if (flat.id !== id || felt.id !== id || flat.rolls.nature !== felt.rolls.nature)
          throw new Error('Unpaired species ' + id);
        if (JSON.stringify(flat) !== JSON.stringify(recipe('2d', id, seed)))
          throw new Error('Unstable portrait');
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
    for (const [index, id] of Object.keys(species).entries()) {
      const a = recipe('3d', id);
      const before = design(a);
      const model = recipe('3d', id, index * 31477);
      const doll = build(model, mats, true);
      if (JSON.stringify(model) !== JSON.stringify(recipe('3d', id, index * 31477)))
        throw new Error('Seed changed');
      seen.add(before.eyes);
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
  const routed = () =>
    p.waitForFunction(() => {
      const [dim, example] = location.hash.slice(1).split('/');
      return document.body.dataset.dimension === (dim || '2d') && document.body.dataset.example === example;
    });
  const ready = async () => {
    await routed();
    await p.waitForSelector('#surface canvas');
    assert.equal(await p.locator('#feedback').isVisible(), false);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  const id = async () => {
    await routed();
    return p.getAttribute('.species[aria-pressed=true]', 'data-species');
  };
  const labels = ['Bunny', 'Bear', 'Cat', 'Monster', 'Alien', 'Slime', 'Robot', 'Rock', 'Human', 'Wildcard'];
  const layout = async () => {
    assert.ok(
      await p.evaluate(() => {
        const body = document.documentElement;
        const header = document.querySelector('header').getBoundingClientRect();
        const bounds = (s) => document.querySelector(s).getBoundingClientRect();
        const fits = (node) => {
          const b = node.getBoundingClientRect();
          return b.left >= 0 && b.right <= innerWidth + 0.01 && b.top >= 0 && b.bottom <= innerHeight + 0.01;
        };
        return (
          body.scrollWidth <= innerWidth &&
          body.scrollHeight <= innerHeight &&
          Math.abs(bounds('#stage').top - header.bottom) < 1 &&
          ['#dimension', '#mode', '.brand'].every(
            (s) => bounds(s).bottom <= header.bottom && fits(document.querySelector(s)),
          ) &&
          [...document.querySelectorAll('.species,#dock,#scenes a')].every(fits)
        );
      }),
      'Everything fits in one viewport',
    );
  };
  const scene = async (name) => {
    await p.tap('#examples');
    assert.ok(await p.isVisible('#scenes'));
    await layout();
    await p.tap('#scenes a[href$="/' + name + '"]');
    await p.waitForURL('**/' + name);
    await routed();
    assert.ok(await p.isHidden('#scenes'));
  };
  const generator = async () => {
    await ready();
    assert.equal(await p.locator('#traits,.trait,#kind').count(), 0);
    assert.deepEqual(await p.locator('.species').allTextContents(), labels);
    await p.waitForFunction(() =>
      [...document.querySelectorAll('.species img')].every((img) => img.naturalWidth > 0),
    );
    await layout();
  };
  await p.goto(url);
  await generator();
  await checkCharacters(p);
  assert.equal(await id(), 'bunny');
  await p.click('[data-species="monster"]');
  await p.click('#random');
  assert.equal(await id(), 'monster');
  await p.click('#undo');
  await p.click('#undo');
  assert.equal(await id(), 'bunny');
  await p.click('#redo');
  assert.equal(await id(), 'monster');
  await p.click('#expand');
  await p.keyboard.press('Escape');
  await p.focus('#examples');
  await p.keyboard.press('ArrowDown');
  assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Glances');
  await p.keyboard.press('Escape');
  assert.equal(await p.getAttribute('#examples', 'aria-expanded'), 'false');
  await p.click('#examples');
  await p.click('#surface canvas');
  assert.ok(await p.isHidden('#scenes'));
  await scene('glances');
  await ready();
  await p.locator('#surface canvas').click({ position: { x: 120, y: 65 } });
  await p.waitForURL('**/#2d');
  const chosen = await id();
  assert.ok(chosen);
  await scene('crowd');
  await p.frameLocator('iframe').locator('#scene').waitFor();
  assert.deepEqual(await p.locator('#scenes a').allTextContents(), [
    'Glances',
    'Crowd',
    'The Shadows',
    'The Umbrella',
    'The Rip',
  ]);
  await p.click('#make');
  for (const [width, height] of [
    [320, 568],
    [667, 375],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await generator();
    await p.tap('#examples');
    await layout();
    await p.tap('#examples');
  }
  await p.tap('[data-dim="3d"]');
  await p.waitForURL('**/#3d');
  await generator();
  assert.equal(await id(), chosen);
  await checkSculptures(p);
  await p.tap('[data-species="bear"]');
  await p.tap('#surface canvas');
  await p.mouse.move(70, 240);
  await p.mouse.down();
  await p.mouse.move(230, 260, { steps: 4 });
  await p.mouse.up();
  await p.tap('[data-species="robot"]');
  await p.tap('#random');
  await p.tap('[data-dim="2d"]');
  await p.waitForURL('**/#2d');
  assert.equal(await id(), 'robot');
  await p.click('#undo');
  await p.click('#undo');
  assert.equal(await id(), 'bear');
  await scene('glances');
  await p.click('#random');
  await p.click('[data-dim="3d"]');
  await p.waitForURL('**/#3d/glances');
  await ready();
  await p.mouse.move(77, 108);
  await p.mouse.down();
  await p.mouse.move(108, 150);
  await p.mouse.up();
  assert.ok(p.url().endsWith('/glances'));
  await p.touchscreen.tap(78, 116);
  await p.waitForURL('**/#3d');
  await ready();
  assert.deepEqual(await p.locator('#scenes a').allTextContents(), [
    'Glances',
    'Fuzzballs',
    'The Express',
    'Seesaw',
    'Little Bureau',
  ]);
  assert.equal(await p.getAttribute('#scenes a:last-child', 'href'), './bureau');
  await p.goto(url + '?capture&seed=7#3d/fuzzballs');
  await p.waitForFunction(() => window.drawai?.scene?.cast?.length === 5);
  await layout();
  await p.touchscreen.tap(175, 396);
  assert.ok(
    await p.evaluate(() => {
      let lift = 0,
        steps = 0;
      for (let i = 0; i < 45; i++) {
        drawai.advance(1 / 30);
        for (const a of drawai.scene.cast) {
          lift = Math.max(lift, a.doll.puppet.position.y);
          steps = Math.max(steps, Math.abs(a.walk));
          if (!a.doll.fur || !Number.isFinite(a.doll.head.rotation.x + a.x)) return false;
        }
      }
      drawai.paint();
      return drawai.input.manual && !drawai.input.down && steps > 0.1 && lift > 0.1;
    }),
  );
  await p.setViewportSize({ width: 980, height: 590 });
  await p.waitForFunction(() => drawai.canvas.width === 980);
  await p.keyboard.press('r');
  await p.keyboard.press('d');
  assert.equal(await p.evaluate(() => drawai.time), 0);
  await scene('express');
  await p.waitForFunction(() => window.drawai?.scene.cast.length === 3);
  assert.ok(await p.isHidden('#dock'));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => drawai.canvas.width === 390);
  await layout();
  await p.touchscreen.tap(137, 414);
  assert.ok(
    await p.evaluate(() => {
      const { cast, camera } = drawai.scene;
      const start = camera.position.clone();
      drawai.advance(0.55);
      drawai.paint();
      return camera.position.distanceTo(start) > 1 && cast[0].puppet.position.y > 0.14;
    }),
    'Locomotive moves and the driver waves on tap',
  );
  await p.mouse.move(295, 445);
  await p.mouse.down();
  await p.mouse.move(83, 471, { steps: 4 });
  await p.mouse.up();
  assert.ok(
    await p.evaluate(() => {
      const { camera } = drawai.scene;
      const before = camera.quaternion.clone();
      drawai.advance(0.46);
      drawai.paint();
      return before.angleTo(camera.quaternion) > 0.66 && !drawai.input.down;
    }),
    'Camera responds to drag',
  );
  await p.keyboard.press('r');
  await p.keyboard.press('d');
  assert.equal(await p.evaluate(() => drawai.time), 0);
  await p.keyboard.press('ArrowRight');
  assert.ok(
    await p.evaluate(() => {
      const { camera } = drawai.scene;
      const before = camera.quaternion.clone();
      drawai.advance(0.16);
      return before.angleTo(camera.quaternion) > 0.12;
    }),
    'Camera responds to the keyboard',
  );
  await scene('seesaw');
  await p.waitForFunction(() => window.drawai?.scene.cast.length === 2);
  assert.ok(await p.isHidden('#dock'));
  const jumps = () =>
    p.evaluate(() => {
      const peaks = [0, 0],
        low = [100, 100];
      const { cast, camera } = drawai.scene;
      for (let i = 0; i < 60; i++) {
        drawai.advance(1 / 30);
        for (const [j, doll] of cast.entries()) {
          const center = doll.head.getWorldPosition(doll.head.position.clone());
          peaks[j] = Math.max(peaks[j], center.y);
          low[j] = Math.min(low[j], center.y);
          camera.updateMatrixWorld();
          center.project(camera);
          if (!Number.isFinite(center.x + center.y) || Math.max(Math.abs(center.x), Math.abs(center.y)) > 1)
            throw new Error('Acrobat out of frame');
        }
      }
      drawai.paint();
      return { peaks, low };
    });
  const normal = await jumps();
  assert.ok(
    normal.peaks.every((peak, j) => peak > normal.low[j] + 2),
    'Both acrobats jump',
  );
  await p.keyboard.press('d');
  await p.touchscreen.tap(145, 477);
  const special = await jumps();
  assert.ok(special.peaks[1] > normal.peaks[1] + 1, 'Tap boosts the next take-off');
  await p.setViewportSize({ width: 960, height: 540 });
  await p.waitForFunction(() => drawai.canvas.width === 960);
  await p.keyboard.press('r');
  await p.keyboard.press('d');
  await jumps();
  await p.tap('#make');
  await p.waitForFunction(() => !window.drawai);
  await generator();
  assert.deepEqual(failed, []);
  console.log('DrawAI studio OK', url);
});
