const assert = require('node:assert/strict');
const local = require('./local.cjs');

local(async (p, origin) => {
  await p.goto((process.env.DRAWAI_URL || origin) + 'bureau?capture');
  const ready = () => p.waitForFunction(() => window.bureau?.world.stats().frame > 1);
  const clickTile = async (x, z, y = 0) => {
    const pt = await p.evaluate(([x, y, z]) => bureau.world.screen(x, y, z), [x, y, z]);
    await p.mouse.click(pt.x, pt.y);
  };
  const zoomedOut = () =>
    p.waitForFunction(() => bureau.world.stats().zoom < 1.01 && !bureau.world.stats().fur);
  await ready();
  await p.click('[data-speed="0"]');
  const initial = await p.evaluate(() => bureau.world.stats());
  assert.equal(initial.fur, 0);
  assert.ok(initial.dolls >= 10);
  const budget = await p.textContent('#money');
  await p.click('[data-tool=press]');
  await clickTile(1, 2);
  assert.equal(await p.textContent('#money'), String(Number(budget) - 80));
  await p.click('[data-tool=select]');
  await clickTile(1, 2, 1.27);
  assert.equal(await p.textContent('#station'), 'Sello');
  await p.click('#upgrade');
  assert.equal(await p.textContent('#level'), 'Nivel 2');
  await p.click('#scrap');
  assert.equal(await p.textContent('#money'), budget);

  await p.click('[data-tool=belt]');
  const [a, b] = await p.evaluate(() => [0, 2].map((x) => bureau.world.screen(x, 0, 2)));
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.mouse.move(b.x, b.y, { steps: 3 });
  await p.mouse.up();
  assert.ok(await p.evaluate(() => [0, 1, 2].every((x) => bureau.sim.at(x, 2)?.kind === 'belt')));
  await p.reload();
  await ready();
  assert.ok(await p.evaluate(() => [0, 1, 2].every((x) => bureau.sim.at(x, 2)?.kind === 'belt')));
  await p.click('[data-speed="0"]');
  await p.click('#follow');
  await p.waitForFunction(() => bureau.world.stats().fur > 0);
  const close = await p.evaluate(() => bureau.world.stats());
  assert.ok(close.fur <= 3);
  await p.click('#home');
  await zoomedOut();
  await p.click('#help');
  await p.click('#reset');
  await Promise.all([p.waitForEvent('load'), p.click('#reset')]);
  await ready();
  await p.click('[data-speed="0"]');
  assert.ok(await p.evaluate(() => !bureau.sim.at(1, 2)));

  const result = await p.evaluate(async () => {
    const { office, orders, deadline } = await import('./src/bureau/office.js');
    const run = (sim, seconds) => {
      for (let i = 0; i < seconds * 60; i++) sim.tick(1 / 60);
    };
    const check = (v, msg) => {
      if (!v) throw new Error(msg);
    };
    const sim = office();
    check(!sim.startTrial(), 'trial before last order');
    check(!sim.edit(-3, 1, 'belt') && !sim.edit(0, 7, 'counter'), 'occupied or out of bounds');
    check(sim.edit(-1, 0, 'remove'), 'remove belt');
    check(!sim.connected(sim.at(-3, 1)), 'counter still connected');
    run(sim, 30);
    const total = sim.state.done;
    run(sim, 10);
    check(total === sim.state.done, 'files jumped a gap');
    sim.edit(-1, 0, 'belt');
    run(sim, 80);
    check(sim.state.order === 1, 'first order');
    sim.edit(-2, 0, 'counter');
    run(sim, 110);
    check(sim.state.order === 3, 'second working intake');
    sim.edit(0, 0, 'press');
    sim.edit(1, 0, 'belt');
    run(sim, 150);
    check(sim.state.order === orders.length && sim.at(0, 0).served > 1, 'split and merge');
    const jobs = (s) => JSON.stringify(s.all().map((c) => c.job));
    const before = jobs(sim);
    check(sim.startTrial(), 'start trial');
    check(!sim.upgrade(sim.at(-3, 1)) && !sim.edit(0, -1, 'remove'), 'construction during trial');
    run(sim, deadline + 1 / 60);
    check(!sim.state.won && !sim.state.trial && sim.events.some((e) => e.type === 'timeout'), 'deadline');
    check(before === jobs(sim), 'lost the regular queue on timeout');
    check(sim.startTrial(), 'retry');
    run(sim, 3);
    const replay = office(JSON.parse(sim.save()));
    replay.cancelTrial();
    check(before === jobs(replay), 'lost the regular queue on cancel after reload');
    for (const tile of replay.all()) replay.upgrade(tile);
    const saved = replay.save();
    replay.startTrial();
    run(replay, deadline);
    check(replay.state.won > 0 && replay.state.won <= deadline, 'upgraded route did not finish');
    return { elapsed: replay.state.won, orders: replay.state.order, saved };
  });
  // The live page saves on pagehide. Load the test layout after that save.
  await p.addInitScript((data) => localStorage.setItem('drawai.bureau.v1', data), result.saved);
  delete result.saved;
  await p.reload();
  await ready();
  await p.click('#trial');
  await p.click('[data-speed="3"]');
  await p.waitForSelector('#diploma[open]');
  await p.click('#continue');
  await p.waitForFunction(() => document.getElementById('order-id').textContent === 'Modo libre');
  await p.click('#home');
  await zoomedOut();
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [667, 375],
    [980, 700],
  ]) {
    await p.setViewportSize({ width, height });
    assert.ok(
      await p.evaluate(() => {
        const buttons = [...document.querySelectorAll('main button')].filter((b) => b.offsetWidth);
        return buttons.every((b) => {
          const { x, y, width, height } = b.getBoundingClientRect();
          return (
            x >= 0 &&
            y >= 0 &&
            x + width <= innerWidth &&
            y + height <= innerHeight &&
            document.elementFromPoint(x + width / 2, y + height / 2)?.closest('button') === b
          );
        });
      }),
      'controls at ' + width,
    );
  }
  await p.tap('#help');
  await p.tap('#resume');
  console.log('Little Bureau OK', { initial, close, result });
});
