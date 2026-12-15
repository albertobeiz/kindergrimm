import {
  TAU,
  beat,
  clamp,
  smooth,
  pulse,
  sheet,
  random,
  dot,
  line,
  scratch,
  shape,
  stroke,
  gradient,
  wash,
  grain,
  cast,
  act,
  portrait,
  dispose,
} from './paper.js';

import { company, place, perform, head, hold } from './peek.js';

const voidInk = '#141322';
function page(w, h, k, seed) {
  const c = sheet(w, h, k),
    r = random(seed + 879);
  const paper = Pencil.background(c.canvas.width, c.canvas.height);
  c.drawImage(paper, 0, 0, w, h);
  // Ghosts of an old fold and scattered strokes of the dark pencil.
  for (const [x, y] of [
    [w * 0.69, 0],
    [0, h * 0.33],
  ]) {
    c.save();
    c.translate(x, y);
    if (!x) c.rotate(-Math.PI / 2);
    const length = x ? h : w;
    const g = c.createLinearGradient(-14, 0, 17, 0);
    for (const [n, col] of [
      [0, '#614a3000'],
      [0.47, '#79624922'],
      [0.53, '#fffbee94'],
      [1, '#eee8df00'],
    ])
      g.addColorStop(n, col);
    c.fillStyle = g;
    c.fillRect(-14, 0, 31, length);
    for (let i = 0; i < 165; i++) {
      const v = r() * length;
      scratch(c, r, r() * 6 - 4, v, r() * 3 - 1, v + r() * 38, 0.3 + r(), '#523f2824');
    }
    c.restore();
  }
  for (let i = 0; i < 146; i++) {
    const x = r() * w,
      y = r() * h,
      sz = 0.26 + r() ** 4 * 2;
    dot(c, x, y, sz, sz * 0.84, '#58413463', r() * TAU);
    for (let j = 0; j < 4; j++) dot(c, x + r() * 14, y + r() * 17, 0.55, r(), '#392c2077');
  }
  for (let i = 0; i < 33; i++) {
    const x = r() * w,
      y = r() * h;
    c.save();
    c.translate(x, y);
    c.rotate(r() * 0.73);
    const k = 0.29 + r() * 0.68;
    c.scale(k, k);
    if (i % 4) {
      line(c, [-8, -1, 7, 0.35], 1.3, '#49392882');
      line(c, [1, -9, -0.3, 9], 1.7, '#49392881');
    } else {
      const path = shape(c, 'M1 -16 L4 -3 13 0 3 3 -1 15 -3 3 -14 -1 -4 -4Z', '#d4a654a9', 1.18, '#57403396');
      c.translate(1, -0.8);
      stroke(c, path, 0.65, '#53433188');
    }
    c.restore();
  }
  // Needle-thin grasses around the two witnesses, drawn in the margins.
  for (const d of [-1, 1]) {
    c.save();
    c.translate(w * 0.5 + d * w * 0.35, h * 0.856);
    c.scale(-d, 1);
    for (let i = 0; i < 170; i++) {
      const x = w * 0.31 * (r() - 0.53),
        y = r() * 10;
      scratch(c, r, x, y, x + 12 + 35 * r(), y - r() * 3, 0.23 + r() * 1.7, '#392b2261');
    }
    for (let i = 0; i < 54; i++) {
      const x = w * 0.29 * r() - 0.15 * w,
        y = r() * 6,
        len = 7 + r() ** 3 * 44;
      const dx = x * 0.06 + r() * 21 - 11;
      scratch(c, r, x, y, x + dx, -len, 0.4 + r() * 2, '#241720aa');
      if (i % 7 === 0) dot(c, x + dx, -len, 1.63, 3.8, '#412e249c', 0.4);
    }
    c.restore();
  }
  return c.canvas;
}
function abyss(w, h, k, seed) {
  const c = sheet(w, h, k),
    r = random(seed ^ 623);
  c.fillStyle = gradient(c, 0, h, '#33243c', '#13111e', '#11111c', '#36334a');
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2700; i++) {
    const x = r() * w,
      y = r() * h;
    scratch(c, r, x, y, x + r() * 74, y - 12 * r(), r() * 2, r() > 0.3 ? '#9283831e' : '#07051188');
    if (i % 4 === 0) dot(c, x, y, r() * 1.3, 0.5 + r(), '#cfbd8991');
  }
  grain(c, w, h, 0.29);
  return c.canvas;
}
function spectators(w, h, seed) {
  const r = random(seed * 9 + 17),
    pairs = [];
  const tones = ['#ffebc5', '#f8eaca', '#9cbeb8', '#e5b35e', '#e8dcca'];
  for (let row = 0; row * 80 < h + 50; row++) {
    for (let x = row % 2 ? 34 : 87; x < w + 44; x += 129) {
      pairs.push({
        x: x + r() * 21 - 10,
        y: row * 80 + r() * 33 - 18,
        phase: r() * TAU,
        r: 10 + r() * 13,
        ratio: 0.64 + r() * 0.63,
        tilt: r() * 0.56 - 0.28,
        style: Math.floor(r() * 6),
        color: tones[Math.floor(r() * tones.length)],
      });
    }
  }
  for (const eye of pairs) {
    const marks = random(Math.floor(eye.phase * 1000));
    eye.sockets = [-1, 1].map((d) => {
      const s = eye.r * (eye.style === 0 ? 1.26 : d === -1 && eye.style === 2 ? 0.71 : 1);
      const rim = Pencil.rough(marks, 0, 0, s + 2, s + 2, 0.089),
        white = Pencil.rough(marks, 0, 0, s, s, 0.066);
      const shading = new Path2D();
      for (let j = 0; j < 10; j++) {
        const px = marks() * s * 1.45 - s * 0.72,
          py = Math.sqrt(s * s - px * px);
        shading.moveTo(px - 1, py - 2);
        shading.lineTo(px + 0.2, py + 0.64);
      }
      return { s, rim, white, shading };
    });
  }
  return pairs;
}
function watch(c, eye, t, target, group) {
  const { x, y, r, ratio, phase, tilt, style, color } = eye;
  const dx = target.x - x,
    dy = target.y - y;
  const scale = Math.max(65, Math.hypot(dx, dy));
  const blink = pulse(((t + phase * 1.6) % 4) - 1.6, 0.139);
  const awake = 0.69 + 0.31 * Math.sin(t * beat * 3 + phase);
  c.save();
  c.translate(x, y + 3 * Math.sin(t * beat * 6 + phase));
  c.rotate(tilt);
  // Let the eyes recede into the ink when a face comes forward.
  let light = 0.72;
  for (const b of group) {
    if (b.covered) continue;
    const dist = Math.hypot(x - b.x, y - b.cy);
    light = Math.min(light, 0.72 - b.reach * 0.64 * smooth((76 * b.k + 2 * r - dist) / 53));
  }
  c.globalAlpha = awake * light;
  for (const d of [-1, 1]) {
    if (style === 0 && d === 1) break;
    c.save();
    c.translate(style === 0 ? 0 : d * r * 1.13, d * 1.2);
    c.rotate(style === 1 ? -d * 0.41 : 0);
    c.scale(1, (1 - blink * 0.96) * ratio * (style === 1 ? 0.59 : 1));
    const { s, rim, white, shading } = eye.sockets[d === 1 ? 1 : 0];
    shape(c, rim, voidInk, 1.2, '#a5917070');
    shape(c, white, color);
    stroke(c, shading, 0.57, '#6143329e');
    c.translate((dx / scale) * s * 0.4, (dy / scale) * s * 0.38);
    if (style === 3) {
      dot(c, 0, 0, s * 0.49, s * 0.49, voidInk);
      dot(c, 0, 0, s * 0.26, s * 0.26, color);
      dot(c, 0, 0, s * 0.15, s * 0.15, voidInk);
    } else {
      dot(c, 0, 0, s * (style === 4 ? 0.14 : 0.46), s * (style === 4 ? 0.6 : 0.49), voidInk);
      dot(c, -s * 0.13, -s * 0.16, s * 0.092, s * 0.104, '#fff9e3');
    }
    c.restore();
  }
  c.restore();
}

// Sample by arclength, not pointer event count. Fibres keep their own
// coordinates as the slit opens, stretches and pulls itself shut.
function extend(points, x, y, born = 0) {
  const prev = points.at(-1);
  if (!prev) {
    points.push({ x, y, s: 0 });
    return;
  }
  const dx = x - prev.x,
    dy = y - prev.y,
    dist = Math.hypot(dx, dy);
  for (let a = 5; a <= dist; a += 5)
    points.push({ x: prev.x + (dx * a) / dist, y: prev.y + (dy * a) / dist, s: prev.s + a, born });
}
function scripted(w, h, id) {
  const points = [];
  for (let i = 0; i <= 150; i++) {
    const u = i / 150;
    const x = w * (0.044 + 0.91 * u);
    const narrow = w / h < 0.94;
    const slope = narrow ? 0.23 : 0.118;
    const y = h * (0.405 + (id ? 1 : -1) * slope * (2 * u - 1) + 0.035 * Math.sin((u * 2.7 + 0.3) * Math.PI));
    extend(points, x, y);
  }
  if (id) points.reverse();
  // Inverse of the opening ease. Each chip takes off from one fixed fibre.
  points.forEach((p, i) => {
    p.s = i * 5;
    p.born = 1.76 * (0.5 - Math.sin(Math.asin(1 - (2 * i) / (points.length - 1)) / 3));
  });
  return points;
}

// A point's normal and the grain of its two torn edges are independent
// of the moving tip. Sample the same curve when casting and clipping.
function section(points, i, length, width, seed, freehand) {
  const { x, y, s } = points[i];
  const a = points[Math.max(0, i - 16)],
    b = points[Math.min(points.length - 1, i + 16)];
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len,
    ny = dx / len;
  const r = random(seed ^ (i * 15731));
  const f = freehand ? 0.5 * clamp(Math.min(s, 2.4 * (length - s)) / 192) : s / points.at(-1).s;
  const bulge = width * Math.max(0, Math.sin(Math.PI * f)) ** 0.81 * smooth((length - s) / 90);
  const roughness = clamp(bulge / 28);
  const centre = 12 * Math.sin(s * 0.022) + 5 * Math.sin(s * 0.058) + r() * 9;
  return [0, 1].map((j) => {
    const d = j ? 1 : -1;
    const offset =
      bulge * (0.92 + 0.094 * Math.sin(s * 0.018 + j * 5) + 0.043 * Math.sin(s * 0.072 + j)) +
      roughness * (r() * 14 - 6);
    const amt = centre * roughness + d * offset;
    return { x: x + amt * nx, y: y + amt * ny, nx: nx * d, ny: ny * d, roughness };
  });
}
function edges(cut) {
  const { points, length, width, seed, freehand } = cut;
  const sides = [[], []];
  const last = Math.min(points.length - 1, Math.floor(length / 5));
  for (let i = 0; i <= last; i++) {
    const [a, b] = section(points, i, length, width, seed, freehand);
    sides[0].push(a);
    sides[1].push(b);
  }
  return sides;
}
function outline(sides) {
  const path = new Path2D();
  for (const p of sides[0]) path.lineTo(p.x, p.y);
  for (let i = sides[1].length - 1; i >= 0; i--) path.lineTo(sides[1][i].x, sides[1][i].y);
  path.closePath();
  return path;
}
function fibres(c, sides, seed) {
  for (const [j, edge] of sides.entries()) {
    const r = random(seed + j * 871);
    for (let i = 2; i < edge.length; i++) {
      const { x, y, nx, ny, roughness } = edge[i],
        a = edge[i - 1];
      const size = (2 + r() ** 2 * 13) * roughness;
      const bx = x + nx * size,
        by = y + ny * size;
      const p = new Path2D();
      p.moveTo(a.x, a.y);
      p.lineTo(x, y);
      p.lineTo(bx + r() * 4, by);
      p.lineTo(a.x + nx * size * 0.58, a.y + ny * size * 0.74);
      p.closePath();
      shape(c, p, r() > 0.53 ? '#fffef2' : '#ede5d7');
      line(c, [x, y, bx + 4 * r(), by - 2], 0.59, '#61473269');
      if (i % 3 === 0) line(c, [x, y, x - nx * size * 0.62 + 4, y - ny * size * 0.62], 0.88, '#fef8e0de');
      if (i >= 4 && r() < 0.054) {
        const prev = edge[i - 4];
        const flap = new Path2D();
        flap.moveTo(prev.x, prev.y);
        flap.lineTo(x, y);
        flap.lineTo(x + nx * size * 2.5 + 3, y + ny * size * 2.5);
        flap.closePath();
        c.save();
        c.translate(4, 5);
        shape(c, flap, '#2b15152e');
        c.restore();
        shape(c, flap, '#fffbee', 0.8, '#a78d7157');
      }
    }
  }
}

function scraps(c, cut, t) {
  for (let i = 3; i < cut.points.length && i * 5 <= cut.length; i += 6) {
    const p = cut.points[i];
    const f = (cut.age - p.born) / 1.34;
    if (f < 0 || f >= 1) continue;
    const r = random(cut.seed * 51 + i);
    const size = (2 + r() ** 2 * 6) * Math.sin(Math.PI * f) * cut.open;
    const x = p.x + (r() - 0.5) * 245 * f;
    const y = p.y - (90 + r() * 175) * Math.sin(f * Math.PI) + f * 155;
    c.save();
    c.translate(x, y);
    c.rotate(t * beat * (5 + (i % 7)) + i);
    c.scale(size * Math.cos(7 * f), size);
    shape(c, 'M-.81 -1 L1 -.5 .44 .95 -1 .65Z', i % 4 === 1 ? '#cfbda3' : '#fffef2', 0.07, '#967f6985');
    c.restore();
  }
}
function tear(guide, progress, open, age, remaining) {
  const length = guide.points.at(-1).s * progress;
  return { ...guide, length, open, age, remaining, width: open * guide.radius };
}

function seat(guide, template, index, side, start, fits) {
  const { points, radius, seed, freehand } = guide;
  // The head stays at this spot as the paper uncovers it. A continuing
  // freehand line never redistributes the creatures already on the page.
  const length = freehand ? Infinity : points.at(-1).s;
  const lips = section(points, index, length, radius, seed, freehand);
  if (fits && !fits(lips[side], template.k)) {
    side = 1 - side;
    if (!fits(lips[side], template.k)) return;
  }
  guide.group.push(place(template, lips[side], index, side, start));
}

function automatic(points, radius, seed, residents, id) {
  const guide = { points, radius, seed, group: [] };
  const slots =
    points.length > 271 ? [0.12, 0.235, 0.355, 0.49, 0.63, 0.762, 0.876] : [0.16, 0.325, 0.493, 0.665, 0.84];
  const roles = id ? [5, 6, 7, 8, 9, 0, 1] : [0, 1, 2, 3, 4, 7, 6];
  slots.forEach((f, i) => {
    const index = Math.round((points.length - 1) * f);
    const side = (i + id + 1) % 2;
    seat(guide, residents[roles[i]], index, side, 0.59 + 0.29 * i + (i % 2 ? 0.13 : 0));
  });
  return guide;
}
export function create(w, h, k, seed) {
  const paper = page(w, h, k, seed),
    inside = abyss(w, h, k, seed);

  const eyes = spectators(w, h, seed);
  const radius = Math.min(0.233 * h, 0.296 * w);
  const residents = company(seed);
  const paths = [0, 1].map((id) => automatic(scripted(w, h, id), radius, seed + id, residents, id));
  let next = 0;
  const witnesses = [cast('fluff', seed, 1), cast('biped', seed, 2)];
  witnesses.forEach((b, i) => {
    b.x = w * (i ? 0.84 : 0.16);
    b.y = h * 0.86;
    b.k = Math.min((0.187 * h) / b.actor.h, w * 0.00163);
  });
  const state = { cuts: [], target: { x: w * 0.5, y: h * 0.5 }, strokes: [] };

  function shortTear(stroke, elapsed) {
    const a = stroke.points[0],
      last = stroke.points.at(-1);
    const angle = last.s < 30 ? -0.22 : Math.atan2(last.y - a.y, last.x - a.x);
    const span = Math.min(0.32 * w, radius * 1.35);
    const dx = Math.cos(angle) * span,
      dy = Math.sin(angle) * span;
    const mx = Math.abs(dx) + 32,
      my = Math.abs(dy) + 32;
    const x = clamp(0.5 * (a.x + last.x), mx, w - mx),
      y = clamp(0.5 * (a.y + last.y), my, h - my);
    const points = [];
    extend(points, x - dx, y - dy);
    extend(points, x + dx, y + dy, elapsed);
    return { ...stroke, points, group: [] };
  }

  // Check the finished rim only when the user has added points. A loop
  // can cut away the very piece of paper a creature was clutching.
  const test = Pencil.sheet(1);
  function fillRim(guide, elapsed) {
    const { points, group } = guide;
    guide.sampled = points.length;
    const opening = outline(edges(tear(guide, 1, 1, elapsed, Infinity)));
    const exposed = ({ x, y, nx, ny }) => !test.isPointInPath(opening, x + 18 * nx, y + 18 * ny);
    for (const b of group) {
      if (!exposed(b.focus)) b.covered = true;
    }
    const fits = (lip, k) => {
      const px = lip.x - lip.nx * 32 * k,
        py = lip.y - lip.ny * 32 * k;
      const margin = 36 * k;
      if (px < margin || px > w - margin || py < margin || py > h - margin || !exposed(lip)) return false;
      return group.every((b) => {
        const bx = b.focus.x - b.focus.nx * 32 * b.k,
          by = b.focus.y - b.focus.ny * 32 * b.k;
        return b.covered || Math.hypot(px - bx, py - by) > 53 * (k + b.k);
      });
    };
    const add = (index) => {
      const i = group.length;
      const role = residents[(guide.first + i) % residents.length];
      seat(guide, role, index, (i + 1) % 2, elapsed + 0.065 * i, fits);
    };
    while (guide.cursor + 16 < points.length && group.length < residents.length) {
      const before = group.length;
      add(guide.cursor);
      guide.cursor += group.length === before ? 9 : 26;
    }
    // A short swipe can fit a second face across from the first one.
    if (group.length === 1 && points.length < 58) add(Math.min(points.length - 17, 29));
  }

  function pointer(kind, input, t) {
    const x = w * input.x,
      y = h * input.y;
    if (kind === 'start') {
      const points = [];
      extend(points, x, y);
      const pointsOnPage = state.strokes;
      if (pointsOnPage.length === 3) pointsOnPage.shift();
      pointsOnPage.push({
        points,
        start: t,
        end: null,
        seed: seed + Math.floor(t * 71),
        radius: radius * 0.78,
        freehand: true,
        group: [],
        first: next,
        cursor: 15,
      });
      next = (next + 3) % residents.length;
    }
    const current = state.strokes.at(-1);
    if (!current || current.end !== null) return;
    if (kind === 'end') current.end = t;
    if (current.points.length < 900) extend(current.points, x, y, t - current.start);
  }

  function step(t, dt, input) {
    const u = t * beat;
    state.strokes = state.strokes.filter((s) => s.end === null || t - s.end < 6.2);
    const target = state.target;
    target.x = input.manual ? w * input.x : w * (0.5 + 0.372 * Math.sin(u * 3));
    target.y = input.manual ? h * input.y : h * (0.43 + 0.288 * Math.cos(u * 5));
    const cuts = (state.cuts = []);
    const first = state.strokes[0],
      last = state.strokes.at(-1);
    const fade = first
      ? 1 - smooth((t - first.start) / 0.56) + (last.end === null ? 0 : smooth((t - last.end - 5.3) / 0.9))
      : 1;
    const age = (t + 3.8) % 8,
      id = Math.floor((t + 3.8) / 8) % 2;
    const fraction = smooth(age / 1.76);
    const open = smooth(age / 1.94) * smooth((8 - age) / 1.4);
    if (fade > 0.001) cuts.push(tear(paths[id], fraction, open * fade, age, 8 - age));
    for (const stroke of state.strokes) {
      const elapsed = t - stroke.start;
      const remaining = stroke.end === null ? Infinity : 6.2 - t + stroke.end;
      const size = smooth((elapsed + 0.06) / 0.47) * smooth(remaining / 1.24);
      let guide = stroke;
      if (stroke.points.length < 32 && (stroke.end !== null || (stroke.points.length < 4 && elapsed > 0.2))) {
        stroke.tap ??= shortTear(stroke, elapsed);
        guide = stroke.tap;
      }
      if (guide.points.length >= 32 && guide.sampled !== guide.points.length) fillRim(guide, elapsed);
      cuts.push(tear(guide, 1, size, elapsed, remaining));
    }
    for (const cut of cuts) perform(cut, t, dt, target, input.manual);
    const cut = cuts.at(-1);
    const anchor = cut.points[Math.floor((0.5 * cut.length) / 5)];
    witnesses.forEach((b, i) => {
      const alarm = 1 - smooth((Math.hypot(anchor.x - b.x, anchor.y - b.y) - radius) * 0.003);
      const sign = i ? 1 : -1;
      act(b, t, dt, anchor.x, anchor.y, clamp(alarm * 0.7 + cut.open * 0.26), sign * (3 + alarm * 9));
    });
  }

  function paint(c, t) {
    const { cuts, target } = state;
    c.drawImage(paper, 0, 0, w, h);
    for (const cut of cuts) {
      if (cut.width < 0.4 || cut.length < 8) continue;
      const edgesOfCut = edges(cut);
      const opening = outline(edgesOfCut);
      const weight = smooth(cut.width / 60);
      c.save();
      c.translate(2, 6);
      stroke(c, opening, 30 * weight, '#44301b15');
      stroke(c, opening, 18 * weight, '#39221839');
      c.restore();
      stroke(c, opening, 19 * weight, '#b9a990');
      stroke(c, opening, 16 * weight, '#fffdf3');
      // When a finger crosses its own stroke, let the ink cover any
      // fibres that would otherwise hang inside the hole.
      if (cut.freehand) fibres(c, edgesOfCut, cut.seed);
      c.save();
      c.clip(opening);
      c.drawImage(inside, 0, 0, w, h);
      wash(c, target.x, target.y, radius * 1.48, '#71392e65', '#411d3400');
      for (const eye of eyes) watch(c, eye, t, target, cut.group);
      for (const b of cut.group) if (!b.covered) head(c, b, t);
      if (!cut.freehand) {
        stroke(c, opening, 28, '#06061147');
        stroke(c, opening, 12, '#0706118c');
      }
      c.restore();
      if (!cut.freehand) fibres(c, edgesOfCut, cut.seed);
      const canHold = (p) =>
        !cut.freehand ||
        !c.isPointInPath(
          opening,
          ((p.x + 12 * p.nx) * c.canvas.width) / w,
          ((p.y + 12 * p.ny) * c.canvas.height) / h,
        );
      for (const b of cut.group) if (!b.covered) hold(c, b, edgesOfCut[b.side], t, canHold);
      scraps(c, cut, t);
    }
    for (const b of witnesses) {
      c.save();
      c.translate(b.x, b.y);
      c.scale(b.k, b.k);
      Characters.shadow(c, b.actor, b.lookX, -0.5, 0.57);
      c.restore();
      portrait(c, b, t, 0.058 * b.fear);
    }
  }
  return {
    w,
    h,
    state,
    step,
    paint,
    pointer,
    dispose: () => dispose([...residents, ...witnesses], paper, inside, test.canvas),
  };
}
