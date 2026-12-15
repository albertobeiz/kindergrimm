export const { TAU, dot, line, random, scratch } = Pencil;
export const period = 16;
export const beat = TAU / period;
const ink = '#201d21';
export const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export const mix = (a, b, k) => a + (b - a) * k;
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
export const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export const pulse = (x, width) => Math.max(0, 1 - (x / width) ** 2) ** 2;
export function stroke(c, path, width, color = ink) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke(path);
}
export function shape(c, d, fill, width = 0, color = ink) {
  const path = typeof d === 'string' ? new Path2D(d) : d;
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (width) stroke(c, path, width, color);
  return path;
}
export function wash(c, x, y, r, ...stops) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
export function gradient(c, top, bottom, ...colors) {
  const g = c.createLinearGradient(0, top, 0, bottom);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
export function sheet(w, h, k = 1) {
  const c = Pencil.sheet(w * k, h * k);
  c.scale(c.canvas.width / w, c.canvas.height / h);
  return c;
}
export function grain(c, w, h, opacity = 0.19) {
  c.save();
  c.globalAlpha = opacity;
  c.globalCompositeOperation = 'overlay';
  c.fillStyle = c.createPattern(Pencil.tooth, 'repeat');
  c.fillRect(0, 0, w, h);
  c.restore();
}

// The same five personalities, face rig and pendulums as the editor.
export function cast(id, seed, index, traits = {}, resolution = 320) {
  const model = Characters.recipe(id, seed === 7 ? undefined : seed * 271 + index * 1181);
  if (seed === 7)
    for (const [key, value] of Object.entries(traits)) {
      const slot = Characters.choices[key].indexOf(value);
      if (slot < 0) throw new Error('Unknown ' + key + ' ' + value);
      model.rolls[key] = Characters.withIndex(key, model.rolls[key], slot);
    }
  const actor = Characters.build(model, resolution);
  return {
    actor,
    life: actor.a.life,
    phase: (index * 2.39 + seed * 0.73) % TAU,
    lookX: 0,
    lookY: 0,
    fear: 0,
    lean: 0,
    x: 0,
    y: 0,
    k: 1,
    walk: null,
    blink: 0,
  };
}
export function act(b, t, dt, tx, ty, alarm = 0, lean = 0, shut = 0) {
  const { phase, actor, life } = b;
  const dx = tx - b.x,
    dy = ty - (b.y - actor.rise * b.k);
  const dist = Math.max(54 * b.k, Math.hypot(dx, dy));
  const react = dt ? ease(life.profile.attention * 10, dt) : 1;
  b.lookX = mix(b.lookX, dx / dist, react);
  b.lookY = mix(b.lookY, dy / dist, react);
  b.lean = mix(b.lean, lean, react);
  b.fear = mix(b.fear, clamp(alarm * life.profile.alarm), react);
  b.near = clamp(1 - dist / (350 * b.k));
  const blink = (t + phase * 1.6) % 4;
  b.blink = Math.max(life.blink, shut, pulse(blink - 1.6, 0.124));
  Life.act(life, t, dt, phase, b.lookX, b.fear, b.near, b.walk, b.lean * 0.01);
}
export function portrait(c, b, t, squash = 0) {
  c.save();
  c.translate(b.x, b.y);
  c.scale(b.k, b.k);
  Characters.paint(c, b.actor, {
    x: b.lookX,
    y: b.lookY,
    fear: b.fear,
    lean: b.lean + b.lookX * 4,
    t,
    phase: b.phase,
    blink: b.blink,
    near: b.near,
    walk: b.walk,
    stretch: 0.026 * Math.sin(t * beat * 5 + b.phase) - squash,
  });
  c.restore();
}
export function dispose(actors, ...sheets) {
  for (const b of actors) Characters.dispose(b.actor);
  for (const c of sheets) c.width = c.height = 0;
}
