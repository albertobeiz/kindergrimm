// Run against the same static entry point used for the demo. No HTTP server.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const entry = pathToFileURL(path.resolve(__dirname, '../crowd.html')).href;

async function depthOrder(page) {
  await page.goto(entry + '?capture&seed=7');
  await page.evaluate(() => {
    const crowd = window.drawai;
    const ctx = crowd.c;
    const draw = ctx.drawImage.bind(ctx);
    // Measure each contact point on the canvas, then track the body drawn over it.
    const actors = new Map(crowd.cast.map((b) => [b.actor.sprite, b.id]));
    const order = [];
    const start = crowd.cast.map((b) => b.ground);
    const ellipse = ctx.ellipse.bind(ctx);
    let footY;
    const soles = [];
    // Sample the painted shoes, including all transforms applied by the rig.
    const lastSupport = new Map();
    const lifted = new Set();
    let plantedFrames = 0;
    let checkSteps = true;
    ctx.ellipse = (x, y, rx, ry, ...args) => {
      if (x === 0 && y === 0 && ry === 4.2) footY = ctx.getTransform().f;
      if (checkSteps && ((rx === 5.3 && ry === 2.1) || (rx === 8.5 && ry === 4.5))) {
        const { a, b, c, d, e, f } = ctx.getTransform();
        soles.push({ x: a * x + c * y + e, y: b * x + d * y + f });
      }
      ellipse(x, y, rx, ry, ...args);
    };
    ctx.drawImage = (image, ...args) => {
      if (actors.has(image)) {
        if (!Number.isFinite(footY)) throw new Error('Missing ground contact');
        const id = actors.get(image);
        const { walk, actor } = crowd.cast[id];
        if (checkSteps && !actor.ball) {
          if (soles.length !== 2) throw new Error('Missing shoes');
          const support = soles[walk.side === 1 ? 0 : 1];
          const prev = lastSupport.get(id);
          if (prev?.slot === walk.slot && walk.lift > 0.35) {
            if (Math.hypot(support.x - prev.x, support.y - prev.y) > 0.002)
              throw new Error('Sliding foot on #' + id);
            plantedFrames++;
            lifted.add(actor.model.id + walk.side);
          }
          lastSupport.set(id, { ...support, slot: walk.slot });
        }
        soles.length = 0;
        order.push({ id, y: footY });
        footY = undefined;
      }
      draw(image, ...args);
    };
    function check() {
      order.length = 0;
      crowd.paint();
      if (order.length !== actors.size || crowd.cast.some((b, i) => b.id !== i))
        throw new Error('Drawing changed the cast');
      for (let i = 1; i < order.length; i++) {
        const back = order[i - 1],
          front = order[i];
        if (back.y > front.y || (back.y === front.y && back.id > front.id))
          throw new Error(
            `At ${crowd.time.toFixed(3)}s, #${front.id} at ${front.y} covered #${back.id} at ${back.y}`,
          );
      }
    }
    for (let i = 0; i < 60; i++) {
      check();
      crowd.advance(1 / 60);
    }
    if (lifted.size !== 4 || plantedFrames < 100)
      throw new Error('Both legs must take a turn on each walking body');
    checkSteps = false;
    for (let i = 0; i < 64; i++) {
      check();
      crowd.advance(0.25);
    }
    crowd.closeup = true;
    crowd.move(0.55, 0.44);
    crowd.pulse();
    crowd.advance(0.35);
    check();
    if (!crowd.cast.some((b, i) => Math.abs(b.ground - start[i]) > 5))
      throw new Error('Nobody moved between rows');
    // A front row that crouches still covers a back row taking a breath.
    crowd.cast.forEach((b, i) => {
      b.sleep = i % 2;
      b.flinch = i % 3 ? 0 : 1;
    });
    check();
  });
}

async function engine(page) {
  await page.goto(entry + '?capture&seed=7');
  const result = await page.evaluate(() => {
    const c = window.drawai;
    const frame = () => c.c.getImageData(0, 0, c.canvas.width, c.canvas.height).data;
    const interactions = new Set();
    const temperaments = new Set(c.cast.map((b) => b.a.life.nature));
    for (let i = 0; i < 64; i++) {
      c.advance(Flock.PERIOD / 64);
      for (const b of c.cast) {
        const { life } = b.a;
        if (
          b.hide > 0.47 &&
          b.ground < b.cover.ground &&
          Math.abs(b.x - b.cover.x) < 33 * (b.scale + b.cover.scale) &&
          b.cover.y - b.y < 35 * (b.scale + b.cover.scale)
        )
          interactions.add('cover');
        if (Math.abs(b.push) > 0.25) interactions.add('push');
        if (Math.abs(b.walk.reach) > 0.2 && !b.actor.ball) interactions.add('arm');
        if (
          life.glance > 0.8 &&
          b.partner?.a.life.glance > 0.8 &&
          (b.partner.x - b.x) * b.lookX + (b.partner.y - b.y) * b.lookY > 0
        )
          interactions.add('glance');
        if (life.echo > 0.65 && b.partner?.a.life.echo < 0.3 && b.partner.id < b.id) interactions.add('echo');
        if (Math.abs(life.swing - life.drag) > 0.06) interactions.add('swing');
        if (life.smile > 0.6 && Math.abs(life.left - life.right) > 1) interactions.add('expression');
      }
    }
    c.paint();
    const before = frame();
    c.advance(Flock.PERIOD);
    c.paint();
    const after = frame();
    let error = 0;
    for (let i = 0; i < before.length; i++) error += Math.abs(before[i] - after[i]);
    c.move(0.74, 0.24);
    c.advance(1);
    const looking = c.cast.filter((b) => b.lookX * (c.x - b.x) + b.lookY * (c.y - b.y) > 0).length;
    c.advance(6);
    const asleep = c.cast.filter((b) => b.sleep > 0.9).length;
    const ring = c.cast.filter((b) => Math.hypot(b.walk.homeX - c.x, b.walk.homeY - c.y) < c.radius);
    const meanDistance = () =>
      ring.reduce((sum, b) => sum + Math.hypot(b.x - c.x, b.y - c.y), 0) / (c.radius * ring.length);
    const dayGap = meanDistance();
    c.press();
    c.advance(1.7);
    const night = c.night;
    const nightGap = meanDistance();
    const watching = c.cast.filter((b) => Math.hypot(b.lookX, b.lookY) < 0.18).length;
    c.advance(3);
    c.release();
    c.advance(0.33);
    const flinched = c.cast.filter((b) => b.flinch > 0.02).length;
    c.advance(1.48);
    const afterRelease = meanDistance();
    if (c.cast.some((b) => b.sleep > 0.5)) throw new Error('A walker fell asleep immediately after release');
    for (let i = 0; i < 100; i++) {
      c.move(i % 2, (i % 7) / 6);
      c.pulse();
      c.advance(0.05);
    }
    const finite = c.cast.every((b) =>
      Number.isFinite(
        b.x +
          b.y +
          b.lean +
          b.velocity +
          b.yaw +
          b.walk.lift +
          b.ground +
          b.a.life.swing +
          b.a.life.pupil +
          b.walk.reach,
      ),
    );
    // Check actual painted pigment, including the offline crowd. A palette
    // of named colours could all be rendered grey by a final compositing pass.
    let coloured = 0;
    for (const { actor } of c.cast) {
      const sprite = actor.sprite;
      const pixel = sprite
        .getContext('2d')
        .getImageData(Math.floor(sprite.width * 0.5), Math.floor((sprite.height * 109) / 184), 1, 1).data;
      if (Math.max(...pixel.slice(0, 3)) - Math.min(...pixel.slice(0, 3)) > 20) coloured++;
    }
    const roles = new Set(c.cast.map((b) => b.role)).size;
    const adjacent = c.cast.filter((b) => b.neighbors.some((n) => n.role === b.role)).length;
    return {
      count: c.cast.length,
      coloured,
      bodies: new Set(c.cast.map((b) => b.actor.model.id)).size,
      roles,
      interactions: [...interactions].sort(),
      temperaments: temperaments.size,
      adjacent,
      seam: error / before.length,
      looking,
      asleep,
      night,
      dayGap,
      nightGap,
      afterRelease,
      watching,
      flinched,
      finite,
      waves: c.waves.length,
      dust: c.dust.length,
    };
  });
  console.log(result);
  assert.equal(result.count, 200);
  assert.ok(result.coloured > 100);
  assert.equal(result.bodies, 3);
  assert.equal(result.roles, 38);
  assert.equal(result.temperaments, 5);
  assert.deepEqual(result.interactions, ['arm', 'cover', 'echo', 'expression', 'glance', 'push', 'swing']);
  assert.equal(result.adjacent, 0);
  assert.ok(result.seam < 0.65);
  assert.ok(result.looking >= 195 && result.asleep > 5 && result.night > 0.97);
  assert.ok(
    result.dayGap > 1 &&
      result.nightGap < result.dayGap * 0.83 &&
      result.afterRelease > result.nightGap + 0.18,
  );
  assert.ok(result.watching > 150 && result.flinched > 10);
  assert.ok(result.finite && result.waves <= 5 && result.dust <= 220);
}

async function live(page) {
  // Observe the live instance without adding a test API to normal sessions.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Flock', {
      configurable: true,
      set(lib) {
        const base = lib.Crowd;
        lib.Crowd = class extends base {
          constructor(...args) {
            super(...args);
            window.live = this;
          }
        };
        Object.defineProperty(window, 'Flock', { value: lib });
      },
    });
  });
  await page.goto(new URL('crowd.html?seed=13', entry).href);
  await page.waitForFunction(() => window.live?.time > 0);
  assert.equal(await page.evaluate(() => live.seed), 13);
  await page.mouse.move(321, 200);
  await page.waitForFunction(() => !live.pointer.auto && Math.abs(live.x - 321) < 5);
  await page.keyboard.press('z');
  await page.waitForFunction(() => live.zoom > 1.8);
  await page.keyboard.press('z');
  await page.waitForFunction(() => live.zoom < 1.12);
  await page.mouse.down();
  await page.waitForFunction(() => live.night > 0.93);
  await page.mouse.up();
  await page.waitForFunction(() => live.waves.length > 0 && live.night < 0.55);
  await page.keyboard.press('p');
  const time = await page.evaluate(() => live.time);
  await page.keyboard.press('h');
  assert.ok(await page.locator('#help').isVisible());
  await page.keyboard.press('Escape');
  await page.keyboard.press('r');
  assert.notEqual(await page.evaluate(() => live.seed), 13);
  assert.equal(await page.evaluate(() => live.time), time);
  const saved = page.waitForEvent('download');
  await page.keyboard.press('s');
  assert.match((await saved).suggestedFilename(), /^drawai-\d+\.png$/);
  await page.keyboard.press('d');
  await page.waitForFunction(() => live.pointer.auto && live.time > 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => live.w === 390 && live.h === 844);
  await page.touchscreen.tap(111, 474);
  await page.waitForFunction(() => live.waves.length > 0);
  assert.equal(await page.evaluate(() => Math.round(live.pointer.x * live.w)), 111);
  assert.equal(await page.evaluate(() => live.cast.length), 200);
  await page.keyboard.down('Space');
  await page.waitForFunction(() => live.held > 0.4);
  await page.keyboard.up('Space');
  assert.ok(await page.evaluate(() => !live.pointer.hold));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(entry);
  await page.waitForFunction(() => window.live?.cast.length === 200);
  assert.equal(await page.evaluate(() => live.time), 0);
  await page.touchscreen.tap(144, 372);
  await page.waitForFunction(() => live.time > 0);
}

(async () => {
  for (const driver of process.argv.includes('--webkit') ? [chromium, webkit] : [chromium]) {
    const browser = await driver.launch();
    try {
      const errors = [];
      const page = await browser.newPage({ viewport: { width: 960, height: 720 }, hasTouch: true });
      page.on('pageerror', (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      page.setDefaultTimeout(7500);
      await depthOrder(page);
      await engine(page);
      await live(page);
      assert.deepEqual(errors, []);
      console.log(driver.name() + ' OK');
    } finally {
      await browser.close();
    }
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
