import { build } from './cabinet.js';
import { clamp, ease } from './kit.js';
import { awake, doors } from './life.js';

// One cast and two hands. Both draw the same characters in the same pose, so one can
// be seen through the other: hold anywhere and a lens opens onto the other dimension.
const hands = { '2d': () => import('./flat.js'), '3d': () => import('./solid.js') };
const other = { '2d': '3d', '3d': '2d' };
// They are put away while another model is on, but never thrown out: Safari lends very few
// WebGL contexts and takes its time to have them back.
const kept = {};
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
let told = false;

const element = (host, tag, name) => {
  const el = document.createElement(tag);
  el.className = name;
  host.append(el);
  return el;
};

export function open(host) {
  const layers = {},
    pointer = { x: 0, y: 0, on: false, until: 0 },
    lens = { x: 0, y: 0, r: 0, speed: 0, goal: 0, wipe: null };
  const rim = element(host, 'i', 'rim'),
    hint = element(host, 'p', 'hint');
  hint.hidden = true;
  let dim, cabinet, life, turning, then, seed, press, frame, last, resize, gone;

  async function layer(name) {
    const { create } = await hands[name]();
    if (gone || layers[name]) return;
    if (!kept[name]) {
      const canvas = document.createElement('canvas');
      canvas.setAttribute('role', 'img');
      kept[name] = { canvas, hand: create(canvas) };
    }
    host.prepend(kept[name].canvas);
    layers[name] = { ...kept[name], cabinet: null, queue: [] };
  }

  function prepare(name, most = Infinity) {
    const l = layers[name];
    if (l.cabinet !== cabinet) {
      const { w, h, tiles } = cabinet;
      l.cabinet = cabinet;
      l.hand.size(w, h, Math.min(devicePixelRatio, 2, Math.sqrt(4.4e6 / (w * h))));
      l.hand.load(cabinet);
      l.queue = [...tiles];
      l.canvas.setAttribute(
        'aria-label',
        'Characters: ' + tiles.map(({ creature }) => creature.plan).join(', '),
      );
    }
    while (l.queue.length && most-- > 0) l.hand.add(l.queue.pop());
  }

  function paint(name) {
    const { tiles, eye } = cabinet;
    prepare(name);
    for (const { creature, x, y, h } of tiles)
      creature.settle(
        name === '3d' ? [Math.atan((eye.x - x) / eye.far), Math.atan((eye.y - y - h / 2) / eye.far)] : [0, 0],
      );
    layers[name].hand.draw(cabinet);
  }

  // ---- the cast ----

  function set(next, door) {
    cabinet = next;
    for (const tile of cabinet.tiles) tile.door = door;
    life = awake(cabinet, quiet.matches);
    host.style.background = cabinet.inks.frame;
  }

  function move(open, done) {
    turning = doors(cabinet, pointer.on ? pointer : { x: 0, y: 0 }, open, quiet.matches);
    then = done;
  }

  function fresh() {
    seed = Math.floor(Math.random() * 0x7fffffff);
    set(build(host.clientWidth, host.clientHeight, seed), 1);
    move(true, tell);
  }

  // The doors shut on one cast and open on the next.
  function deal() {
    if (!cabinet) fresh();
    else if (then !== fresh) move(false, fresh);
  }

  function tell() {
    then = null;
    if (told) return;
    hint.textContent = 'Tap somebody. Hold to see them in ' + other[dim].toUpperCase() + '.';
    hint.hidden = false;
    setTimeout(() => (hint.hidden = true), 9000);
  }

  // ---- the lens ----

  function finish() {
    dim = other[dim];
    Object.assign(lens, { wipe: null, r: 0, speed: 0, goal: 0 });
  }

  function wipe() {
    const toggle = document
      .querySelector('#dimension [data-dim="' + other[dim] + '"]')
      ?.getBoundingClientRect();
    const box = host.getBoundingClientRect();
    const x = toggle ? toggle.left + toggle.width / 2 - box.left : cabinet.w / 2,
      y = toggle ? toggle.top + toggle.height / 2 - box.top : 0;
    const far = Math.hypot(Math.max(x, cabinet.w - x), Math.max(Math.abs(y), cabinet.h - y)) + 8;
    Object.assign(lens, { x, y, r: 0, goal: 0, wipe: { time: 0, far } });
  }

  function focus(dt) {
    const { wipe } = lens;
    if (wipe) {
      wipe.time += dt / (quiet.matches ? 0.01 : 0.85);
      lens.r = wipe.far * ease(wipe.time);
      if (wipe.time >= 1) finish();
    } else {
      lens.speed += ((lens.goal - lens.r) * 420 - lens.speed * 30) * dt;
      lens.r += lens.speed * dt;
      if (lens.r < 1 && !lens.goal) lens.r = lens.speed = 0;
      if (press) {
        const pace = 1 - Math.exp(-26 * dt);
        lens.x += (press.x - lens.x) * pace;
        lens.y += (press.y - press.lift - lens.y) * pace;
      }
    }
    const base = layers[dim],
      top = layers[other[dim]],
      on = Boolean(top) && lens.r > 0;
    base.canvas.style.cssText = '';
    if (top)
      top.canvas.style.cssText = on
        ? `z-index:1;clip-path:circle(${lens.r}px at ${lens.x}px ${lens.y}px)`
        : 'visibility:hidden';
    rim.style.cssText = on
      ? `width:${2 * lens.r}px;height:${2 * lens.r}px;transform:translate(${lens.x - lens.r}px,${lens.y - lens.r}px)`
      : 'display:none';
    return on;
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    pointer.on = Boolean(press) || now < pointer.until;
    life.step(dt, pointer);
    if (turning && !turning(dt)) {
      turning = null;
      then?.();
    }
    const both = focus(dt);
    paint(dim);
    const second = other[dim];
    if (both) paint(second);
    // The other hand gets ready while nobody is looking, one character at a time.
    else if (!turning && layers[second]) {
      const l = layers[second];
      const late = l.cabinet !== cabinet || l.queue.length;
      if (late) {
        prepare(second, 1);
        if (!l.queue.length) l.hand.draw(cabinet);
      }
    } else if (!turning && layers[second] === undefined) {
      layers[second] = null;
      layer(second).catch(() => {});
    }
  }

  // ---- hands on ----

  function at(e) {
    const box = host.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  }

  function track(e) {
    if (!cabinet) return;
    const [x, y] = at(e);
    pointer.x = x / cabinet.unit;
    pointer.y = -y / cabinet.unit;
    pointer.until = performance.now() + 2600;
    if (!press) return;
    if (!lens.goal && Math.hypot(x - press.x, y - press.y) > 9) peek();
    if (lens.goal) Object.assign(press, { x, y });
  }

  function peek() {
    clearTimeout(press.timer);
    if (lens.wipe || !layers[other[dim]]) return;
    lens.goal = clamp(cabinet.unit * 0.92, 84, 200);
    lens.x = press.x;
    lens.y = press.y - press.lift;
  }

  function down(e) {
    if (e.button || !e.isPrimary || !cabinet) return;
    const [x, y] = at(e);
    // A finger would hide what it is pointing at.
    press = { x, y, lift: e.pointerType === 'touch' ? 64 : 0, timer: setTimeout(peek, 230) };
    host.setPointerCapture(e.pointerId);
    track(e);
    told = true;
    hint.hidden = true;
  }

  function up(e) {
    if (!press || !e.isPrimary) return;
    clearTimeout(press.timer);
    if (!lens.goal && e.type === 'pointerup') {
      const { x, y } = pointer;
      const tile = cabinet.tiles.find(
        (t) => x > t.left - 0.03 && x < t.right + 0.03 && y > t.y - 0.03 && y < t.y + t.h + 0.03,
      );
      if (tile) life.perform(tile);
    }
    lens.goal = 0;
    press = null;
  }

  host.addEventListener('pointermove', track);
  host.addEventListener('pointerdown', down);
  host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', up);
  host.addEventListener('contextmenu', (e) => e.preventDefault());

  const watch = new ResizeObserver(() => {
    clearTimeout(resize);
    resize = setTimeout(() => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!cabinet || !w || !h || (w === cabinet.w && h === cabinet.h)) return;
      if (then === fresh) return fresh();
      set(build(w, h, seed), 0);
      turning = then = null;
    }, 140);
  });
  watch.observe(host);

  return {
    async show(next) {
      if (!layers[next]) {
        delete layers[next];
        await layer(next);
      }
      if (gone) return;
      if (!cabinet) {
        dim = next;
        deal();
        last = performance.now();
        frame = requestAnimationFrame(tick);
        return;
      }
      if (lens.wipe) finish();
      if (next !== dim) wipe();
    },
    deal,
    close() {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(resize);
      watch.disconnect();
      for (const l of Object.values(layers)) l?.hand.rest();
    },
  };
}
