import { act, beat, cast, dot, line, mix, pulse, smooth } from './paper.js';

// Size is a property of the drawing. It never follows the length or width
// of a moving tear. The cast alternates between the two openings.
const parts = [
  [1.12, 'ochre', 'egg', 'cyclops', 'fang', 'tuft', 'curls', 'curious'],
  [0.92, 'wine', 'loaf', 'cat', 'tooth', 'cat', 'striped', 'grumpy'],
  [1.55, 'petrol', 'round', 'saucer', 'needles', 'horn', 'spiky', 'curious'],
  [1.04, 'chalk', 'pebble', 'ragdoll', 'seam', 'bunny', 'salt', 'shy'],
  [1.18, 'lilac', 'pear', 'trio', 'tiny', 'antenna', 'shag', 'skittish'],
  [0.97, 'sage', 'bean', 'stitches', 'crooked', 'twig', 'dapple', 'shy'],
  [1.24, 'rust', 'round', 'wild', 'buck', 'flop', 'curls', 'curious'],
  [1.36, 'indigo', 'square', 'moth', 'fang', 'curl', 'shag', 'grumpy'],
  [0.89, 'blush', 'dumpling', 'oracle', 'grin', 'plume', 'velvet', 'dreamy'],
  [1.16, 'teal', 'egg', 'sleepless', 'grit', 'bear', 'patch', 'skittish'],
];

export function company(seed) {
  return parts.map(([size, color, body, eyes, mouth, extras, finish, nature], i) => {
    const b = cast(
      'ball',
      seed,
      6 + i,
      { color, body, eyes, mouth, extras, finish, nature },
      Math.round(235 * size),
    );
    b.k = size;
    return b;
  });
}

// Keep a separate expression and spring state for every appearance, even
// when two hand-drawn openings borrow the same ink and pigment sheets.
export function place(template, focus, index, side, start) {
  const life = Life.create(template.life.nature);
  const actor = { ...template.actor, a: { ...template.actor.a, life } };
  const angle = Math.atan2(-focus.nx, focus.ny);
  return { ...template, actor, life, index, side, start, angle, reach: 0, depth: 0, focus };
}

export function perform(cut, t, dt, target, manual) {
  const group = cut.group;
  for (const [i, b] of group.entries()) {
    const age = cut.age - b.start;
    const { phase, k, life, focus, angle } = b;
    const dx = Math.sin(angle),
      dy = -Math.cos(angle);
    const curious = life.nature === 'curious';
    const shy = life.nature === 'shy' || life.nature === 'skittish';
    const close = smooth(1 - Math.hypot(target.x - focus.x, target.y - focus.y) / (130 * k));
    const enter = smooth(age / (shy ? 0.76 : curious ? 0.46 : 0.59));
    const retreat = smooth((cut.remaining - 0.09 - (i % 3) * 0.14) / 0.82);
    const pause = pulse(age - 2.25 - phase * 0.41, 0.6);
    const duck = shy ? Math.max(0.7 * pause, close * 0.94) : pause * 0.14;
    const sway = Math.sin(t * beat * 4 + phase);
    b.reach = enter * retreat;
    // Small overshoot when the snout clears the lip, then a look around.
    const peek =
      34 * b.actor.a.height + 4 * sway + 8 * pulse(age - 0.54, 0.23) + (curious ? 14 * close : 0) - duck * 50;
    b.depth = k * mix(-88, peek, b.reach);
    const turn = k * Math.sin(t * beat * 3 + phase) * 4 + 0.08 * b.depth * sway;
    b.x = focus.x + dx * b.depth - dy * turn;
    b.cy = focus.y + dy * b.depth + dx * turn;
    b.y = b.cy + b.actor.rise * k;
    b.tilt = angle + 0.13 * sway + 0.135 * pause;
    const peer = group[i % 2 ? i - 1 : i + 1];
    const exchange = !manual && peer && peer.reach > 0.88 && b.reach > 0.88;
    Life.exchange(life, t + Math.floor(i / 2) * 0.89, i % 2 === 1, exchange ? 0.92 : 0);
    const glance = life.glance;
    act(
      b,
      t,
      dt,
      mix(target.x, peer?.focus.x ?? target.x, glance),
      mix(target.y, peer?.focus.y ?? target.y, glance),
      shy ? close * 0.75 : 0,
    );
  }
}

export function head(c, b, t) {
  if (b.reach <= 0) return;
  const angle = b.tilt + b.life.tilt,
    cos = Math.cos(angle),
    sin = Math.sin(angle);
  c.save();
  c.translate(b.x, b.cy);
  c.rotate(angle);
  c.scale(b.k, b.k);
  c.translate(0, b.actor.rise);
  // Cancel the grounded body squash. Only slide and tilt behind the paper.
  Characters.paint(c, b.actor, {
    x: cos * b.lookX + sin * b.lookY,
    y: cos * b.lookY - sin * b.lookX,
    t,
    phase: b.phase,
    blink: b.blink,
    fear: b.fear,
    near: b.near,
    lean: 0,
    stretch: -b.life.nod,
  });
  c.restore();
}

// Fingertips find the rim on either side of the face. The hands slide
// out from behind the lip at different times and curl over the fibres.
export function hold(c, b, edge, t, canHold) {
  if (b.depth < -12 * b.k || b.index >= edge.length) return;
  const cos = Math.cos(b.angle),
    sin = Math.sin(b.angle);
  const at = edge[b.index];
  const gap = (at.x - b.x) * -sin + (at.y - b.cy) * cos;
  if (gap < -7 * b.k || gap > 65 * b.k) return;
  for (const d of [-1, 1]) {
    let best = null,
      score = 32 * b.k;
    const x = at.x + d * 38 * b.k * cos,
      y = at.y + d * 38 * b.k * sin;
    for (let i = Math.max(0, b.index - 20); i < Math.min(edge.length, b.index + 21); i++) {
      const p = edge[i],
        distance = Math.hypot(x - p.x, y - p.y);
      if (distance < score) {
        score = distance;
        best = p;
      }
    }
    if (!best || !canHold(best)) continue;
    const wrap = smooth((gap / b.k + 7 - (d > 0 ? 7 : 0)) / 22);
    c.save();
    c.translate(best.x, best.y);
    c.rotate(Math.atan2(-best.nx, best.ny));
    c.scale(d * b.k, b.k);
    c.globalAlpha = wrap;
    c.translate(0, -12 * (1 - wrap));
    dot(c, 1, 7, 15, 6, '#26161746');
    const ink = b.actor.a.light ? '#675145' : '#2e2029';
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 7.4;
      const end = 6 + (j === 1 ? 6 : 1) + Math.sin(t * beat * 8 + j + b.phase) * 1.6;
      line(c, [x * 0.55, -9, x, -2, x + 1, end], 8.3, '#15141c');
      line(c, [x * 0.55, -9, x - 1, 0, x, end - 2], 4.6, ink);
      line(c, [x - 1, 2, x + 0.5, end - 3], 1.2, '#b09a7a');
      dot(c, x + 1, end - 1, 1.3, 1.8, '#d7c7a6', -0.25);
    }
    c.restore();
  }
}
