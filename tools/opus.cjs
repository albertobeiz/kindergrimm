const assert = require('node:assert/strict');

// Opus 5.6: the casting, the tricks, who looks at whom, and one cast for two hands.
async function checkCasts() {
  const { build } = await import('../src/opus/cabinet.js');
  const { place, touch } = await import('../src/opus/kit.js');
  const { names, side, swatch } = await import('../src/opus/stuff.js');
  for (const name of names) {
    const { relief, mean } = swatch(name);
    assert.ok(relief.length === side ** 2 && relief.every(Number.isFinite), 'Holes in the ' + name);
    const rough = Math.sqrt(relief.reduce((sum, x) => sum + (x - mean) ** 2, 0) / relief.length);
    assert.ok(rough > 0.04, 'Nothing to touch ' + name);
  }
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const [w, h] = [
      [1380, 775],
      [390, 789],
      [667, 329],
      [2560, 1340],
    ][seed % 4];
    const { tiles, cols, rows, unit, eye } = build(w, h, seed);
    const area = { small: 1, tall: 2, long: 2, big: 4 };
    assert.equal(
      tiles.reduce((sum, { kind }) => sum + area[kind], 0),
      cols * rows,
      'Holes in the wall',
    );
    for (const t of tiles) {
      assert.ok(t.left >= 0 && t.right <= w / unit && t.y >= -h / unit && t.y + t.h <= 0, 'Out of the wall');
      const beside = t.near.filter(
        (o) => (o.left < t.right && o.right > t.left) || (o.y < t.y + t.h && o.y + o.h > t.y),
      );
      assert.ok(beside.length && beside.every(({ wall }) => wall !== t.wall), 'Same colour next door');
      for (const o of tiles)
        assert.ok(
          o === t || o.left > t.right || o.right < t.left || o.y > t.y + t.h || o.y + o.h < t.y,
          'Overlap',
        );
      seen.add(t.creature.plan);

      // Everybody fits: nobody goes through the floor and the front does not cut anybody.
      const { creature, left, right, y } = t;
      creature.settle();
      for (const part of creature.parts) {
        const { m } = part.j;
        if (Math.hypot(m[0], m[1], m[2]) < 0.01) continue;
        for (const point of touch(part)) {
          const p = place(m, point),
            near = eye.far / (eye.far - p[2]);
          const across = eye.x + (p[0] - eye.x) * near,
            up = eye.y + (p[1] - eye.y) * near;
          assert.ok(
            across > left && across < right && up < y + t.h && p[1] > y - 0.03,
            'Out of its niche ' + creature.plan,
          );
        }
      }
    }
    const stuffs = new Set(tiles.flatMap(({ creature }) => creature.parts.map(({ stuff }) => stuff)));
    assert.ok(stuffs.size > 3, 'All of them are made of the same');
    assert.deepEqual(
      [...stuffs].filter((name) => name !== 'bare' && !names.includes(name)),
      [],
    );
    const cast = tiles.map(({ creature }) => creature.plan);
    assert.equal(cast.filter((plan) => plan === 'mop').length, 1, 'One of them has hair, and only one');
    assert.equal(new Set(cast).size, cast.length, 'Cast twice');
  }
  assert.equal(seen.size, 22);
}

async function checkTricks() {
  const { build } = await import('../src/opus/cabinet.js');
  const { awake } = await import('../src/opus/life.js');
  const pose = (creature) =>
    creature.joints.map(({ m }) => Array.from(m, (x) => x.toFixed(4)).join()).join('|');
  for (let seed = 1; seed <= 12; seed++) {
    const { tiles } = build(1380, 775, seed),
      twin = build(1380, 775, seed).tiles;
    for (const [i, { creature }] of tiles.entries()) {
      const { life, time, plan, eyes } = creature;
      creature.settle();
      const rest = pose(creature);
      twin[i].creature.settle();
      assert.equal(rest, pose(twin[i].creature), 'Unstable seed ' + plan);
      assert.ok(eyes.length, 'Nobody is looking ' + plan);
      const poses = new Set();
      for (life.q = 0; life.q < time; life.q += 0.1) {
        creature.settle();
        poses.add(pose(creature));
      }
      assert.ok(poses.size > 11 && ![...poses].join().includes('NaN'), 'No trick ' + plan);
      // It ends where it began. Whatever has shrunk to nothing does not count.
      const still = (q) => {
        life.q = q;
        creature.settle();
        return creature.joints.map(({ m }) => (Math.hypot(m[0], m[1], m[2]) < 0.01 ? null : [...m]));
      };
      const [end, start] = [still(time), still(-1)];
      for (const [j, a] of end.entries()) {
        const b = start[j];
        assert.equal(!a, !b, 'Something is left over ' + plan);
        assert.ok(!a || a.every((x, k) => Math.abs(x - b[k]) < 0.09), 'It ends with a jump ' + plan);
      }
    }
  }

  // Every eye follows the pointer, and a trick turns the heads of the neighbours.
  const cabinet = build(1380, 775, 5),
    life = awake(cabinet, false);
  const run = (seconds, pointer) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      life.step(1 / 60, pointer);
      for (const { creature } of cabinet.tiles) creature.settle();
    }
  };
  const right = cabinet.w / cabinet.unit;
  for (const [x, way] of [
    [-9, -1],
    [right + 9, 1],
  ]) {
    run(1.2, { x, y: -2, on: true });
    const looks = cabinet.tiles.flatMap(({ creature }) => creature.eyes.map(({ gaze }) => gaze.m[6] * way));
    assert.ok(looks.filter((x) => x > 0).length > looks.length * 0.95, 'Somebody is not following');
    assert.ok(cabinet.sun[0] * way > 0.4, 'The sun is not following');
  }
  const tile = cabinet.tiles.find(({ creature }) => creature.life.q < 0);
  life.perform(tile);
  run(0.7, { x: 0, y: 0, on: true });
  assert.ok(tile.creature.life.q > 0, 'Nothing happened');
  assert.ok(
    tile.near.every(({ mind }) => mind.look === tile),
    'Nobody turned to watch',
  );
  run(6, { x: 0, y: 0, on: true });
  assert.equal(tile.creature.life.q, -1, 'It never stops');
}

// The flat hand prints its texture with WebGL. Without it there is less of everything,
// but everybody is still there.
async function checkPress(p) {
  const [drawn, printed] = await p.evaluate(async () => {
    const { build } = await import('./src/opus/cabinet.js');
    const { create } = await import('./src/opus/flat.js');
    const page = () => {
      const canvas = document.createElement('canvas'),
        cabinet = build(600, 400, 5),
        hand = create(canvas);
      for (const tile of cabinet.tiles) {
        tile.door = 0;
        tile.creature.settle();
      }
      hand.size(600, 400, 1);
      hand.load(cabinet);
      hand.draw(cabinet);
      return canvas.getContext('2d').getImageData(0, 0, 600, 400).data;
    };
    // How much of the page is not the same.
    const apart = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4)
        if ([0, 1, 2].some((k) => Math.abs(a[i + k] - b[(i + k) % b.length]) > 9)) n++;
      return (4 * n) / a.length;
    };
    const { random } = Math,
      { getContext } = HTMLCanvasElement.prototype;
    // Every speck is the same, so only the texture can make a difference.
    Math.random = () => 0.5;
    const texture = page();
    HTMLCanvasElement.prototype.getContext = function (type, ...more) {
      return type.startsWith('webgl') ? null : getContext.call(this, type, ...more);
    };
    const plain = page();
    HTMLCanvasElement.prototype.getContext = getContext;
    Math.random = random;
    return [apart(plain, plain.slice(0, 4)), apart(texture, plain)];
  });
  assert.ok(drawn > 0.6, 'Nobody without WebGL');
  assert.ok(printed > 0.1, 'Nothing was printed');
}

module.exports = async (p, url) => {
  await checkCasts();
  await checkTricks();
  await p.goto(url + '#2d/opus-5.6');
  await checkPress(p);

  // Both hands are ready, and only one of them shows.
  await p.waitForFunction(() => document.querySelectorAll('.surface canvas').length === 2);
  const layers = () =>
    p.locator('.surface canvas').evaluateAll((all) =>
      all.map(({ style, ariaLabel }) => ({
        hidden: style.visibility === 'hidden',
        lens: style.clipPath,
        ariaLabel,
      })),
    );
  const settled = () =>
    p.waitForFunction(() => {
      const all = [...document.querySelectorAll('.surface canvas')];
      return (
        all.length === 2 &&
        all.every((c) => c.ariaLabel) &&
        all.filter((c) => c.style.visibility === 'hidden').length === 1
      );
    });
  await settled();
  assert.ok(await p.isHidden('#deal'), 'R is enough');

  // Hold and a lens opens onto the other dimension. Let go and it closes.
  await p.mouse.move(400, 300);
  await p.mouse.down();
  await p.waitForFunction(() => document.querySelector('.rim').getBoundingClientRect().width > 120);
  assert.equal((await layers()).filter(({ lens }) => lens.startsWith('circle(')).length, 1);
  await p.mouse.move(600, 380, { steps: 4 });
  await p.waitForFunction(() => {
    const { left, width } = document.querySelector('.rim').getBoundingClientRect();
    return Math.abs(left + width / 2 - 600) < 12;
  });
  await p.mouse.up();
  await settled();

  // Changing the dimension keeps the cast. R deals another one.
  const [{ ariaLabel }] = await layers();
  const shown = () =>
    p.evaluate(() =>
      [...document.querySelectorAll('.surface canvas')].findIndex((c) => c.style.visibility !== 'hidden'),
    );
  const before = await shown();
  await p.click('[data-dim="3d"]');
  await p.waitForFunction((before) => {
    const all = [...document.querySelectorAll('.surface canvas')];
    return all[before].style.visibility === 'hidden' && !all[1 - before].style.clipPath;
  }, before);
  assert.ok((await layers()).every((layer) => layer.ariaLabel === ariaLabel));
  const another = (old) =>
    p.waitForFunction(
      (old) => [...document.querySelectorAll('.surface canvas')].some((c) => c.ariaLabel !== old),
      old,
    );
  await p.keyboard.press('r');
  await p.setViewportSize({ width: 390, height: 844 });
  await another(ariaLabel);

  // When it is this narrow there is a button too, and the hint leaves room for it.
  await settled();
  const [now] = await layers();
  await p.click('#deal');
  await another(now.ariaLabel);
  for (const width of [390, 320]) {
    await p.setViewportSize({ width, height: 640 });
    const [hint, deal] = await p.evaluate(() => {
      const hint = document.querySelector('.hint');
      hint.textContent = 'Tap somebody. Hold to see them in 3D.';
      hint.hidden = false;
      return [hint, document.getElementById('deal')].map((el) => el.getBoundingClientRect().toJSON());
    });
    assert.ok(hint.left >= 0 && hint.right < deal.left && hint.bottom < 640, 'The hint is in the way');
  }
};
