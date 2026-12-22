const assert = require('node:assert/strict');
const session = require('./local.cjs');

const names = { 'astra-6.3': 'Astra 6.3', 'opus-5.6': 'Opus 5.6' };

// The page around the grids: addresses, controls and layout, with every model.
async function studio(p, url) {
  const failed = [];
  p.on('response', (r) => {
    if (r.status() >= 400) failed.push(r.url());
  });
  const ready = async (dim, model = 'astra-6.3') => {
    await p.waitForFunction(
      ([dim, model]) => {
        const { dimension, model: current } = document.body.dataset;
        return (
          dimension === dim &&
          current === model &&
          document.querySelector('.surface canvas') &&
          feedback.hidden
        );
      },
      [dim, model],
    );
    assert.equal(await p.locator('.surface').count(), 1);
    assert.equal((await p.innerText('#model')).trim(), names[model]);
    assert.equal(await p.getAttribute('[data-dim][aria-current]', 'data-dim'), dim);
    assert.equal(await p.getAttribute('a[data-model][aria-current]', 'data-model'), model);
    assert.ok(await p.isHidden('#models'));
    assert.deepEqual(
      await p
        .locator('button,a')
        .evaluateAll((all) => all.map((n) => n.id || n.dataset.dim || n.dataset.model || n.className)),
      ['brand', 'model', ...Object.keys(names), '2d', '3d', 'expand', 'deal'],
    );
    assert.ok(
      await p.evaluate(() => {
        const page = document.documentElement;
        const header = document.querySelector('header').getBoundingClientRect();
        return (
          page.scrollWidth <= innerWidth &&
          page.scrollHeight <= innerHeight &&
          document.getElementById('expand').getBoundingClientRect().right <= innerWidth &&
          [...document.querySelectorAll('canvas')].every((canvas) => {
            const { top, bottom, width } = canvas.getBoundingClientRect();
            return (
              Math.abs(top - header.bottom) < 1 && Math.abs(bottom - innerHeight) < 1 && width === innerWidth
            );
          })
        );
      }),
      'The grid fills the page below the header',
    );
  };

  await p.goto(url);
  await ready('2d');
  await p.locator('.surface').click({ position: { x: 120, y: 65 } });
  await p.keyboard.press('r');
  await ready('2d');
  await p.tap('[data-dim="3d"]');
  await p.waitForURL('**/#3d/astra-6.3');
  await ready('3d');
  await p.locator('.surface').click({ position: { x: 120, y: 65 } });
  assert.ok(p.url().endsWith('#3d/astra-6.3'));

  // The other model keeps the dimension, and a key goes on to the next one.
  await p.tap('#model');
  assert.ok(await p.isVisible('#models'));
  await p.tap('[data-model="opus-5.6"]:visible');
  await p.waitForURL('**/#3d/opus-5.6');
  await ready('3d', 'opus-5.6');
  await p.keyboard.press('m');
  await ready('3d');
  await p.keyboard.press('m');
  await ready('3d', 'opus-5.6');

  await p.click('#expand');
  assert.ok(
    await p.evaluate(() => document.querySelector('canvas').getBoundingClientRect().height === innerHeight),
  );
  await p.keyboard.press('Escape');
  for (const model of Object.keys(names))
    for (const [width, height] of [
      [320, 568],
      [667, 375],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await p.goto(url + '#2d/' + model);
      await ready('2d', model);
      assert.ok(await p.isVisible('#deal'), 'There is no R to press');
      const { x, y, width: w, height: h } = await p.locator('#deal').boundingBox();
      assert.ok(w >= 44 && h >= 44 && x + w < width && y + h < height, 'Out of reach');
    }
  // Links from before there was a choice of model.
  for (const [hash, dim] of [
    ['#2d/miradas', '2d'],
    ['#3d/express', '3d'],
    ['#2d/glances', '2d'],
    ['#3d', '3d'],
  ]) {
    await p.goto(url + hash);
    await ready(dim);
  }
  assert.deepEqual(failed, []);
}

// Each part has a browser of its own, and they all run at once. Opus is checked with a
// mouse and the rest with a finger.
(async () => {
  const parts = { studio, astra: require('./astra.cjs'), opus: require('./opus.cjs') };
  await Promise.all(
    Object.entries(parts).map(async ([name, run]) => {
      const start = Date.now();
      await session(run, name !== 'opus');
      console.log('DrawAI ' + name + ' OK', ((Date.now() - start) / 1000).toFixed(1) + ' s');
    }),
  );
})();
