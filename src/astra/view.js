import { duet, ripple } from './felt/movement.js';
import { recipe, randomSeed, species } from './models.js';

// The graphite hand is a set of classic scripts that share globals, in this order.
await Promise.all(
  ['sketch', 'pencil', 'faces', 'life', 'oddities', 'characters'].map((name) => {
    const script = document.createElement('script');
    script.src = new URL(name + '.js', import.meta.url);
    script.async = false;
    document.head.append(script);
    return new Promise((done, fail) => Object.assign(script, { onload: done, onerror: fail }));
  }),
);
const paper = 'url(' + Pencil.paper.toDataURL('image/jpeg', 0.84) + ')';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const cache = {};
const pointer = { x: 0, y: 0, until: 0 };
let surface,
  frame = 0,
  version = 0,
  active = null;
const engines = { '2d': () => import('./draw.js'), '3d': () => import('./sculpt.js') };

const gridShape = (w, h) => (w / h < 0.85 ? [3, 5] : w / h < 1.38 ? [5, 4] : [7, 4]);

function arrange() {
  const { stage, slots } = active;
  const w = surface.clientWidth,
    h = surface.clientHeight;
  if (!w || !h) return;
  const [cols, rows] = gridShape(w, h);
  active.cols = cols;
  active.rows = rows;
  if (w !== active.width || h !== active.height)
    stage.size(w, h, Math.min(devicePixelRatio, 2.25, Math.sqrt(2e6 / (w * h))));
  active.width = w;
  active.height = h;
  const innerW = w * 0.95;
  const innerH = h * 0.95;
  for (const [i, slot] of slots.entries()) {
    slot.x = (w - innerW) / 2 + (((i % cols) + 0.5) * innerW) / cols;
    slot.y = (h - innerH) / 2 + ((Math.floor(i / cols) + 0.5) * innerH) / rows;
    slot.w = innerW / cols;
    slot.h = innerH / rows;
  }
}

function fillGrid() {
  const { slots, stage, cols, rows, deal } = active;
  while (slots.length > cols * rows) stage.dispose(slots.pop().actor);
  const until = performance.now() + 23;
  while (slots.length < cols * rows) {
    const model = deal(slots.length);
    const phase = (slots.length * 2.39 + model.rolls.body * 0.01) % 6.28;
    slots.push({ actor: stage.build(model), phase, lookX: 0, lookY: 0 });
    if (performance.now() > until) break;
  }
}

function size() {
  if (!active) return;
  arrange();
  fillGrid();
  arrange();
}

function idle(i, slot, t) {
  const { cols, rows } = active;
  // Alternate who starts a glance. Adjacent pairs meet each other's gaze.
  const beat = Math.floor(t / 2.5);
  const sideways = beat % 3 !== 2;
  const index = sideways ? i % cols : Math.floor(i / cols);
  const end = (sideways ? cols : rows) - 1;
  const direction = index === 0 ? 1 : index === end ? -1 : (index + beat) % 2 === 0 ? 1 : -1;
  const peer = i + direction * (sideways ? 1 : cols);
  // Every pair has its own beat. The first gesture travels to the neighbour.
  const clock = (t % 2.5) + 0.13 * (Math.min(i, peer) % 5);
  Life.exchange(slot.actor.a.life, clock, peer < i, reduced.matches ? 0 : 1);
  const weight = 0.78 + 0.12 * Math.sin(slot.phase + t);
  return sideways ? [direction * weight, 0.1 * Math.sin(t + slot.phase)] : [0.06, direction * weight];
}

function animate(now) {
  const view = active;
  if (!view) return;
  const { stage, slots, cols, rows } = view;
  const dt = Math.min(0.09, (now - view.last) / 1000);
  view.last = now;
  const t = reduced.matches ? 0 : (now - view.start) / 1000;
  const sculpt = view.dim === '3d';
  const following = pointer.until > now;
  if (view.signal && now - view.signal.start > 3400) view.signal = null;
  if (slots.length < cols * rows) {
    fillGrid();
    arrange();
  }
  for (const [i, slot] of slots.entries()) {
    let x, y;
    const life = slot.actor.a.life;
    slot.near = 0;
    slot.action = undefined;
    if (following) {
      const dx = pointer.x - slot.x,
        dy = pointer.y - slot.y;
      const len = Math.max(Math.hypot(dx, dy), Math.min(slot.w, slot.h) * 0.31);
      x = dx / len;
      y = dy / len;
      Life.exchange(life, 0, false, 0);
      slot.near = Math.max(0, 1 - Math.hypot(dx, dy) / (0.63 * Math.min(slot.w, slot.h)));
    } else if (sculpt) {
      const pair = duet(life, t + Math.floor(i / cols) * 0.421, i % cols, cols, reduced.matches);
      slot.action = pair;
      x = pair.x ? pair.x * pair.attention : 0.35 * Math.sin(t + slot.phase);
      y = 0.115 * Math.sin(t * 2 + slot.phase);
    } else [x, y] = idle(i, slot, t);
    if (sculpt) {
      const signal = view.signal;
      if (signal && !reduced.matches) {
        const age = (now - signal.start) / 1000;
        const action = ripple(life, age, (slot.x - signal.x) / slot.w, (slot.y - signal.y) / slot.h);
        if (action.attention || action.hand) {
          slot.action = action;
          x += (action.x - x) * action.attention;
          y += (action.y - y) * action.attention;
        }
      }
    } else {
      const lx = following ? x : -0.61 + 0.23 * Math.sin(t * 0.63);
      const ly = following ? y : -0.46;
      const blend = 1 - Math.exp(-dt * 8);
      slot.lightX ??= lx;
      slot.lightY ??= ly;
      slot.lightX += (lx - slot.lightX) * blend;
      slot.lightY += (ly - slot.lightY) * blend;
    }
    if (!reduced.matches) {
      const distraction = Math.sin(t * 2.3 + slot.phase);
      if (life.nature === 'dreamy' && distraction > 0.45) {
        x *= 1 - distraction;
        y += (-0.72 - y) * distraction;
      } else if (life.nature === 'shy' && slot.near && distraction > 0) {
        y += (0.86 - y) * slot.near * distraction;
        x *= 1 - slot.near * distraction;
      }
    }
    const rate = 1 - Math.exp(-dt * (9 + slot.phase) * life.profile.attention);
    slot.lookX += (x - slot.lookX) * rate;
    slot.lookY += (y - slot.lookY) * rate;
  }
  stage.draw(slots, t, reduced.matches ? 0 : dt);
  frame = requestAnimationFrame(animate);
}

function stop() {
  version++;
  cancelAnimationFrame(frame);
  if (active) for (const slot of active.slots) active.stage.dispose(slot.actor);
  active = null;
  pointer.until = 0;
  surface.replaceChildren();
}

// Every call deals a new cast.
async function show(dim) {
  stop();
  const ticket = version;
  if (!cache[dim]) {
    const engine = await engines[dim]();
    if (ticket !== version) return;
    const canvas = document.createElement('canvas');
    cache[dim] = { canvas, stage: engine.create(canvas) };
  }
  const { canvas, stage } = cache[dim];
  surface.append(canvas);
  const offset = randomSeed() % species.length;
  const now = performance.now();
  active = {
    dim,
    stage,
    slots: [],
    last: now - 16,
    start: now,
    deal: (i) => recipe(dim, species[(i * 7 + offset) % species.length], randomSeed()),
  };
  size();
  animate(now);
}

function point(event) {
  const box = surface.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
  pointer.until = performance.now() + 2500;
}

function press(e) {
  if (!active || e.button !== 0 || !e.isPrimary) return;
  point(e);
  // In 3D a tap sends a wave through the grid.
  active.signal = { x: pointer.x, y: pointer.y, start: performance.now() };
}

export function open(host) {
  surface = host;
  surface.style.setProperty('--paper', paper);
  surface.addEventListener('pointermove', point);
  surface.addEventListener('pointerdown', press);
  new ResizeObserver(size).observe(surface);
  let dim;
  return {
    show: (next) => show((dim = next)),
    deal: () => show(dim),
    close: stop,
  };
}
