import { duet, ripple, react } from './felt/movement.js';
import { stories, recipe, randomSeed, species } from './models.js';

const surface = document.querySelector('#surface');
const feedback = document.querySelector('#feedback');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const cache = {};
const pointer = { x: 0, y: 0, until: 0 };
let story;
let frame = 0,
  version = 0,
  active = null,
  gesture;
const engines = { '2d': () => import('./draw.js'), '3d': () => import('./sculpt.js') };

const gridShape = (w, h) => (w / h < 0.85 ? [3, 5] : w / h < 1.38 ? [5, 4] : [7, 4]);

function arrange() {
  if (!active) return;
  const { dim, example, stage, slots } = active;
  const w = surface.clientWidth,
    h = surface.clientHeight;
  if (!w || !h) return;
  const grid = example === 'glances';
  const [cols, rows] = grid ? gridShape(w, h) : [1, 1];
  active.cols = cols;
  active.rows = rows;
  if (w !== active.width || h !== active.height)
    stage.size(w, h, Math.min(devicePixelRatio, 2.25, Math.sqrt((grid ? 2e6 : 4e6) / (w * h))));
  active.width = w;
  active.height = h;
  const innerW = grid ? w * 0.95 : w;
  const innerH = grid ? h * 0.95 : h;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    slot.x = (w - innerW) / 2 + (((i % cols) + 0.5) * innerW) / cols;
    slot.y = (h - innerH) / 2 + ((Math.floor(i / cols) + 0.5) * innerH) / rows;
    slot.w = innerW / cols;
    slot.h = innerH / rows;
    slot.scale = grid ? 0.78 : Math.min(0.81, 600 / Math.min(w, h));
    if (!example) {
      slot.y += h * 0.027;
      if (dim === '3d') slot.scale = Math.min(0.82, 660 / Math.min(w, h));
    }
  }
}

function add(view, model) {
  const { stage, example, slots } = view;
  const phase = (slots.length * 2.39 + model.rolls.body * 0.01) % 6.28;
  slots.push({
    model,
    actor: stage.build(model, !!example),
    grid: example === 'glances',
    phase,
    lookX: 0,
    lookY: 0,
  });
}

function fillGrid(view) {
  const { slots, stage, cols, rows } = view;
  while (slots.length > cols * rows) stage.dispose(slots.pop().actor);
  const until = performance.now() + 23;
  while (slots.length < cols * rows) {
    const i = slots.length;
    add(view, view.deal(i));
    if (performance.now() > until) break;
  }
}

function size() {
  if (!active) return;
  arrange();
  if (active.example === 'glances') {
    fillGrid(active);
    arrange();
  }
}
new ResizeObserver(size).observe(surface);

function idle(i, slot, t) {
  const { example, cols, rows } = active;
  if (!example) {
    return [Math.sin(t * 0.875 + 1.3) * 0.51, Math.sin(t * 1.35) * 0.24 - 0.11];
  }
  // Alternate who starts a glance. Adjacent pairs meet each other's gaze.
  const beat = Math.floor(t / 2.5);
  const sideways = beat % 3 !== 2;
  const index = sideways ? i % cols : Math.floor(i / cols);
  const end = (sideways ? cols : rows) - 1;
  const direction = index === 0 ? 1 : index === end ? -1 : (index + beat) % 2 === 0 ? 1 : -1;
  if (slot.actor.a?.life) {
    const peer = i + direction * (sideways ? 1 : cols);
    // Every pair has its own beat. The first gesture travels to the neighbour.
    const clock = (t % 2.5) + 0.13 * (Math.min(i, peer) % 5);
    Life.exchange(slot.actor.a.life, clock, peer < i, reduced.matches ? 0 : 1);
  }
  const weight = 0.78 + 0.12 * Math.sin(slot.phase + t);
  return sideways ? [direction * weight, 0.1 * Math.sin(t + slot.phase)] : [0.06, direction * weight];
}

function animate(now) {
  const view = active;
  if (!view) return;
  const { stage, slots, cols, rows, example } = view;
  const dt = Math.min(0.09, (now - view.last) / 1000);
  view.last = now;
  const t = reduced.matches ? 0 : (now - view.start) / 1000;
  const sculpt = view.dim === '3d';
  if (sculpt && gesture && example === 'glances' && !gesture.sent && now - gesture.start > 265) {
    broadcast(now);
  }
  if (view.signal && now - view.signal.start > 3400) view.signal = null;
  if (example === 'glances' && slots.length < cols * rows) {
    fillGrid(view);
    arrange();
  }
  for (const [i, slot] of slots.entries()) {
    let x, y;
    const life = slot.actor.a?.life;
    slot.near = 0;
    if (pointer.until > now) {
      const dx = pointer.x - slot.x,
        dy = pointer.y - slot.y;
      const len = Math.max(Math.hypot(dx, dy), Math.min(slot.w, slot.h) * 0.31);
      x = dx / len;
      y = dy / len;
      if (life) {
        Life.exchange(life, 0, false, 0);
        slot.near = Math.max(0, 1 - Math.hypot(dx, dy) / (0.63 * Math.min(slot.w, slot.h)));
      }
    } else if (sculpt && example === 'glances') {
      const pair = duet(life, t + Math.floor(i / cols) * 0.421, i % cols, cols, reduced.matches);
      slot.action = pair;
      x = pair.x ? pair.x * pair.attention : 0.35 * Math.sin(t + slot.phase);
      y = 0.115 * Math.sin(t * 2 + slot.phase);
    } else [x, y] = idle(i, slot, t);
    if (sculpt) {
      const signal = view.signal;
      if (pointer.until > now || !example) slot.action = undefined;
      if (signal && !reduced.matches) {
        const age = (now - signal.start) / 1000;
        if (example) {
          const action = ripple(life, age, (slot.x - signal.x) / slot.w, (slot.y - signal.y) / slot.h);
          if (action.attention || action.hand) {
            slot.action = action;
            x += (action.x - x) * action.attention;
            y += (action.y - y) * action.attention;
          }
        } else slot.action = react(life, age, signal.x < slot.x ? -1 : 1);
      }
      slot.brush =
        !example && !reduced.matches && (pointer.until > now || gesture)
          ? {
              x: pointer.x,
              y: pointer.y,
              strength: gesture ? 1.26 : Math.min(0.9, (pointer.until - now) / 500),
            }
          : null;
    }
    if (life && view.dim === '2d') {
      const activeLight = pointer.until > now;
      const lx = activeLight ? x : -0.61 + 0.23 * Math.sin(t * 0.63);
      const ly = activeLight ? y : -0.46;
      const blend = 1 - Math.exp(-dt * 8);
      slot.lightX ??= lx;
      slot.lightY ??= ly;
      slot.lightX += (lx - slot.lightX) * blend;
      slot.lightY += (ly - slot.lightY) * blend;
    }
    if (life && !reduced.matches) {
      const distraction = Math.sin(t * 2.3 + slot.phase);
      if (life.nature === 'dreamy' && distraction > 0.45) {
        x *= 1 - distraction;
        y += (-0.72 - y) * distraction;
      } else if (life.nature === 'shy' && slot.near && distraction > 0) {
        y += (0.86 - y) * slot.near * distraction;
        x *= 1 - slot.near * distraction;
      }
    }
    const rate = 1 - Math.exp(-dt * (9 + slot.phase) * (life ? life.profile.attention : 1));
    slot.lookX += (x - slot.lookX) * rate;
    slot.lookY += (y - slot.lookY) * rate;
  }
  stage.draw(slots, t, reduced.matches ? 0 : dt, view.spin);
  frame = requestAnimationFrame(animate);
}

function stop() {
  version++;
  story?.dispose();
  story = null;
  cancelAnimationFrame(frame);
  if (active) for (const slot of active.slots) active.stage.dispose(slot.actor);
  active = null;
  pointer.until = 0;
  gesture = null;
  surface.replaceChildren();
  feedback.hidden = true;
}

export async function show(dim, example, model, select) {
  const spin = dim === '3d' && !example && !active?.example && active?.dim === dim ? active.spin : 0;
  stop();
  const ticket = version;
  if (example === 'crowd') {
    const iframe = document.createElement('iframe');
    iframe.title = 'Crowd and butterfly';
    iframe.allowFullscreen = true;
    iframe.src = 'crowd.html';
    surface.append(iframe);
    return;
  }
  try {
    if (Object.hasOwn(stories, example)) {
      const { hint, load } = stories[example];
      const [{ play }, engine] = await Promise.all([import('./stories/stage.js'), load?.()]);
      if (ticket !== version) return;
      story = play(surface, example, hint, engine?.create);
      return;
    }
    if (!cache[dim]) {
      feedback.textContent = 'Preparing characters…';
      feedback.hidden = false;
      const engine = await engines[dim]();
      if (ticket !== version) return;
      const canvas = document.createElement('canvas');
      const stage = engine.create(canvas);
      cache[dim] = { canvas, stage };
    }
    const { canvas, stage } = cache[dim];
    feedback.hidden = true;
    surface.append(canvas);
    const ids = Object.keys(species);
    const offset = randomSeed() % ids.length;
    const now = performance.now();
    const view = (active = {
      dim,
      stage,
      example,
      slots: [],
      select,
      last: now - 16,
      start: now,
      deal: (i) => recipe(dim, ids[(i * 7 + offset) % ids.length], randomSeed()),
      spin,
    });
    if (!example) add(view, model);
    size();
    animate(now);
  } catch (e) {
    console.error(e);
    stop();
    feedback.textContent =
      dim === '3d'
        ? 'Could not open the 3D scene. Check that WebGL is turned on.'
        : 'Could not draw the character.';
    feedback.hidden = false;
  }
}

function point(event) {
  const box = surface.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
  pointer.until = performance.now() + 2500;
}

function broadcast(now) {
  gesture.sent = true;
  active.signal = { ...pointer, start: now };
}

surface.addEventListener('pointerdown', (e) => {
  if (!active || e.button !== 0 || !e.isPrimary) return;
  point(e);
  gesture = { start: performance.now(), id: e.pointerId, x: e.clientX, y: e.clientY, spin: active.spin };
  surface.setPointerCapture(e.pointerId);
});
surface.addEventListener('pointermove', (e) => {
  if (!active) return;
  point(e);
  if (
    gesture?.id === e.pointerId &&
    active.dim === '3d' &&
    active.example === 'glances' &&
    !gesture.sent &&
    Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) >= 7
  )
    broadcast(performance.now());
  if (gesture?.id === e.pointerId && active.dim === '3d' && !active.example) {
    active.spin = gesture.spin + (e.clientX - gesture.x) * 0.012;
    pointer.until = 0;
  }
});
surface.addEventListener('pointerup', (e) => {
  if (!active || gesture?.id !== e.pointerId) return;
  const drag = Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y);
  const sent = gesture.sent;
  if (
    active.dim === '3d' &&
    !sent &&
    drag < 7 &&
    (!active.example || performance.now() - gesture.start >= 265)
  )
    broadcast(performance.now());
  const select = !gesture.sent;
  gesture = null;
  if (select && drag < 7 && active.example === 'glances') {
    point(e);
    const chosen = active.slots.find(
      (a) => Math.abs(a.x - pointer.x) < a.w / 2 && Math.abs(a.y - pointer.y) < a.h / 2,
    );
    if (chosen) active.select(chosen.model);
  }
});
surface.addEventListener('lostpointercapture', () => {
  gesture = null;
});
