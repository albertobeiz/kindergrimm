const assert = require('node:assert/strict');
const local = require('./local.cjs');

const names = ['shadows', 'umbrella', 'rip'];
// Measure the sprites at the canvas, including the character painter's
// own transforms. The changing aperture must only reveal or hide them.
async function checkTear(p) {
  const { count, spread, peak } = await p.evaluate(() => {
    const f = drawai,
      c = f.canvas.getContext('2d');
    const draw = c.drawImage,
      sizes = new Map();
    let spread = 0,
      peak = 0;
    c.drawImage = function (image, ...args) {
      const group = f.scene.state.cuts[0].group;
      if (group.some((b) => b.actor.sprite === image)) {
        const m = this.getTransform();
        const width = Math.hypot(m.a, m.b);
        const area = Math.abs(m.a * m.d - m.b * m.c);
        if (!sizes.has(image)) sizes.set(image, [width, area]);
        const [w, a] = sizes.get(image);
        spread = Math.max(spread, Math.abs(width / w - 1), Math.abs(area / a - 1));
      }
      return draw.call(this, image, ...args);
    };
    try {
      for (let i = 0; i < 64; i++) {
        f.advance(f.period / 64);
        f.paint();
        const cut = f.scene.state.cuts[0];
        if (cut.open > 0.98) peak = Math.max(peak, cut.group.filter((b) => b.depth > 0).length);
      }
    } finally {
      delete c.drawImage;
    }
    return { count: sizes.size, spread, peak };
  });
  assert.ok(peak >= 4 && count >= 8, 'rip needs two casts with several faces on screen');
  assert.ok(spread < 1e-5, 'rip sprite scale drift ' + spread);
  console.log('rip', count, 'characters, peak', peak, 'scale drift', spread.toExponential(2));
}

local(async (p, localURL) => {
  const url = process.env.DRAWAI_URL || localURL;
  p.setDefaultTimeout(12000);
  await p.setViewportSize({ width: 980, height: 735 });
  await p.goto(url + '?capture&seed=7#2d/shadows');
  const ready = async (name) => {
    await p.waitForFunction(
      (id) =>
        document.body.dataset.example === id &&
        window.drawai?.scene &&
        drawai.canvas === document.querySelector('#surface canvas'),
      name,
    );
    assert.ok(await p.isHidden('#dock'));
  };
  const advance = (dt) =>
    p.evaluate((seconds) => {
      drawai.advance(seconds);
      drawai.paint();
    }, dt);
  for (const id of names) {
    if (id !== names[0]) {
      await p.click('#examples');
      await p.click('a[href="#2d/' + id + '"]');
    }
    await ready(id);
    const seam = await p.evaluate(() => {
      const f = drawai,
        c = f.canvas.getContext('2d');
      const frame = (dt) => {
        f.advance(dt);
        f.paint();
        return c.getImageData(0, 0, c.canvas.width, c.canvas.height).data;
      };
      const a = frame(f.period),
        b = frame(f.period);
      let diff = 0;
      for (let i = 0; i < a.length; i += 4) diff += Math.abs(a[i] - b[i]);
      return diff / (a.length / 4);
    });
    assert.ok(seam < 0.45, id + ' loop mismatch ' + seam);
    if (id === 'rip') await checkTear(p);
    const box = await p.locator('#surface canvas').boundingBox();
    const move = (x, y, n = 1) => p.mouse.move(box.width * x, box.y + box.height * y, { steps: n });
    await move(0.2, 0.6);
    await p.mouse.down();
    await move(0.45, 0.32, 9);
    const anchors = () =>
      p.evaluate(() => drawai.scene.state.cuts.at(-1).group.map((b) => [b.k, b.focus.x, b.focus.y]));
    let before;
    if (id === 'rip') {
      await advance(0.85);
      before = await anchors();
    }
    await move(0.82, 0.61, 9);
    await advance(0.78);
    if (id === 'rip') {
      const after = await anchors();
      assert.ok(before.length >= 2 && after.length > before.length, 'more faces as the line grows');
      assert.deepEqual(after.slice(0, before.length), before, 'existing faces stay anchored');
    }
    const result = await p.evaluate(() => {
      const { scene: s, input } = drawai;
      if (!input.down || !input.manual) return false;
      if (s.lamp) return s.lamp.dark > 0.96 && s.lamp.x > 0.76 * s.w;
      if (s.roof)
        return (
          s.roof.gust > 0.95 &&
          s.roof.x > 0.65 * s.w &&
          s.actors.some((b) => b.walk.lift > 0.12) &&
          s.actors.every((b) => b.x >= 0 && b.x <= s.w)
        );
      const points = s.state.strokes.at(-1).points;
      return points.length > 50 && points.some((p) => p.y < 0.37 * s.h) && s.state.cuts.at(-1).width > 100;
    });
    assert.ok(result, id + ' drag');
    await p.mouse.up();
    await advance(0.9);
    assert.ok(
      await p.evaluate(() => {
        const { scene: s, input } = drawai;
        return (
          !input.down &&
          (s.lamp ? s.lamp.dark < 0.02 : s.roof ? s.roof.gust < 0.04 : s.state.strokes.at(-1).end !== null)
        );
      }),
      id + ' release',
    );
    await advance(6.7);
    assert.ok(
      await p.evaluate(() => {
        const { scene: s, input } = drawai;
        return (
          !input.manual &&
          !input.down &&
          (s.lamp ? s.lamp.dark < 0.02 : s.roof ? s.roof.gust < 0.04 : !s.state.strokes.length)
        );
      }),
      id + ' automatic recovery',
    );
    await p.click('#expand');
    await p.waitForFunction(() => drawai.canvas.height === innerHeight);
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => drawai.canvas.height < innerHeight);
    await p.keyboard.press('r');
    await advance(0.3);
    await p.keyboard.press('d');
    assert.equal(await p.evaluate(() => drawai.time), 0);
    console.log(id, 'loop', seam.toFixed(4), 'drag OK');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  for (const id of names) {
    await p.tap('#examples');
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll('#scenes a')].every(
            (a) => a.getBoundingClientRect().right <= innerWidth,
          ),
      ),
    );
    await p.tap('a[href="#2d/' + id + '"]');
    await ready(id);
    assert.ok(await p.isHidden('#scenes'));
    await p.touchscreen.tap(155, 388);
    await advance(0.55);
    assert.ok(await p.evaluate(() => drawai.input.manual && !drawai.input.down));
    if (id === 'rip')
      assert.ok(
        await p.evaluate(() => {
          const cut = drawai.scene.state.cuts.at(-1);
          return cut.width > 50 && cut.group.filter((b) => !b.covered).length >= 2;
        }),
        'tap opens a populated tear',
      );
  }
  await p.tap('#make');
  await p.waitForFunction(() => !window.drawai && document.querySelector('#surface canvas'));
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(url + '#2d/rip');
  await p.waitForSelector('#surface canvas');
  const still = () => p.evaluate(() => document.querySelector('#surface canvas').toDataURL());
  const a = await still();
  await p.waitForTimeout(170);
  assert.equal((await still()) === a, true);
  await p.touchscreen.tap(150, 330);
  await p.waitForTimeout(360);
  assert.ok((await still()) !== a);
  console.log('Stories OK', url);
});
