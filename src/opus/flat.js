import * as ink from './ink.js';
import { blend, clamp, hex, place, ring, tau } from './kit.js';
import { span } from './stuff.js';

// The flat hand. It cuts everything out of flat colours, with no outlines and no
// gradients, and ink.js prints on top. The sun is the same one that lights solid.js.
const shade = 0.42;
// How large a grain of ink is, in pixels of the page.
const tooth = 0.6;

// ---- outlines, in cells, seen straight from the front ----

const length = (m, i) => Math.hypot(m[i], m[i + 1], m[i + 2]);

// Once around something, in as many steps as it deserves.
const circle = Array.from({ length: 96 }, (_, i) => [Math.cos((i / 96) * tau), Math.sin((i / 96) * tau)]);
const round = (n, f) => Array.from({ length: n }, (_, i) => f(...circle[(i * 96) / n]));
const steps = (size) => (size < 8 ? 16 : size < 40 ? 32 : size < 130 ? 48 : 96);

function ellipse(m, p, r, n) {
  const [x, y] = place(m, p);
  let e = 0,
    f = 0,
    g = 0;
  for (let i = 0; i < 3; i++) {
    const a = m[i * 3] * r[i],
      b = m[i * 3 + 1] * r[i];
    e += a * a;
    f += a * b;
    g += b * b;
  }
  return round(n, (s, t) => {
    const u = e * s + f * t,
      v = f * s + g * t,
      far = Math.sqrt(s * u + t * v) || 1;
    return [x + u / far, y + v / far];
  });
}

// The outline of a convex solid is the farthest point in every direction.
const hull = (m, n, farthest) =>
  round(n, (x, y) => place(m, farthest(m[0] * x + m[1] * y, m[3] * x + m[4] * y, m[6] * x + m[7] * y)));

// The points of all of them but the slabs go around so that the first one is opposite
// the last one, the second one opposite the last but one, and so on.
const outline = {
  ball({ p, r, corner, j: { m } }, n) {
    if (corner === 2) return ellipse(m, p, r, n);
    const q = corner / (corner - 1);
    return hull(m, n, (...d) => {
      const h = d.reduce((sum, x, i) => sum + Math.abs(x * r[i]) ** q, 0) ** (1 / q);
      return d.map((x, i) => p[i] + r[i] * Math.sign(x) * (Math.abs(x * r[i]) / h) ** (q - 1));
    });
  },
  turned({ p, profile, deep, convex, j: { m } }, n) {
    if (convex)
      return hull(m, n, (x, y, z) => {
        const flat = Math.hypot(x, z * deep) || 1e-6;
        let best = -Infinity,
          at;
        for (const ring of profile) {
          const far = ring[0] * flat + ring[1] * y;
          if (far > best) [best, at] = [far, ring];
        }
        return [p[0] + (at[0] * x) / flat, p[1] + at[1], p[2] + (at[0] * z * deep * deep) / flat];
      });
    // A waist is only ever seen from the side.
    const tilt = Math.hypot(m[3], m[4]) || 1;
    const nx = (m[4] / tilt) * length(m, 0),
      ny = (-m[3] / tilt) * length(m, 0);
    const side = (s) =>
      profile.map(([r, y]) => {
        const [cx, cy] = place(m, [p[0], p[1] + y, p[2]]);
        return [cx + s * r * nx, cy + s * r * ny];
      });
    return [...side(1), ...side(-1).reverse()];
  },
  cap: ({ p, r, wide, j: { m } }, n) => ellipse(m, p, [r * Math.sin(wide), r * Math.sin(wide), 0], n),
  slab: ({ p, outline, j: { m } }) => outline.map(([x, y]) => place(m, [p[0] + x, p[1] + y, p[2]])),
  // A tube is a thick line.
  tube: ({ line, j: { m } }) => line.map((q) => place(m, q)),
  lid({ p, r, up, j: { m } }, n) {
    const [x, y] = place(m, p),
      R = r * length(m, 3),
      tilt = Math.hypot(m[3], m[4]) || 1;
    const nx = (m[3] / tilt) * up,
      ny = (m[4] / tilt) * up,
      open = (-m[5] / length(m, 3)) * up;
    // Half a circle there, and half an ellipse back.
    const half = (bulge) =>
      circle
        .slice(0, 49)
        .filter((_, i) => i % (96 / n) === 0)
        .map(([s, t]) => [x + R * (bulge * t * nx - s * ny), y + R * (bulge * t * ny + s * nx)]);
    return [...half(1).reverse(), ...half(open)];
  },
};

function polygon(c, points) {
  c.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
}

// Every part shows up several times in a frame, so its outline is only worked out once.
function trace(part, pixel) {
  const { type, r, wide, j } = part;
  part.points = outline[type](part, steps((type === 'cap' ? r : wide) * length(j.m, 0) * pixel));
  part.path = new Path2D();
  polygon(part.path, part.points);
  if (type !== 'tube') part.path.closePath();
}

function cut(c, { type, path, r, j: { m } }, ink) {
  if (type === 'tube') {
    c.lineWidth = 2 * r * length(m, 0);
    c.strokeStyle = ink;
    c.stroke(path);
  } else {
    c.fillStyle = ink;
    c.fill(path);
  }
}

// Which side of a turned part looks at us, as a u coordinate.
const facing = (m) => Math.atan2(m[2] / length(m, 0), m[8] / length(m, 6)) / tau;

function paint(c, part) {
  const { p, type, r, deep = type === 'ball' ? r[2] / r[0] : 1 } = part,
    { m } = part.j;
  const middle = facing(m);
  for (const { ink, points } of part.paint) {
    c.beginPath();
    for (const turn of [-1, 0, 1]) {
      let seen = false;
      const shape = points.map(([u, v]) => {
        const at = u + turn - middle;
        if (Math.abs(at) < 0.25) seen = true;
        const a = (clamp(at, -0.25, 0.25) + middle) * tau;
        const [radius, y] = ring(part, v);
        return place(m, [p[0] + radius * Math.sin(a), p[1] + y, p[2] + radius * deep * Math.cos(a)]);
      });
      if (!seen) continue;
      polygon(c, shape);
      c.closePath();
    }
    c.fillStyle = ink;
    c.fill();
  }
}

// ---- prints ----

// How far the shade gets into a part. A thin board has very little of it.
function depth({ type, wide, thick, profile, j: { m } }) {
  if (type === 'slab') return Math.min(0.09, 1.6 * thick) * length(m, 0);
  if (type === 'tube') return 1.5 * wide * length(m, 0);
  const tall = profile ? Math.abs(profile[profile.length - 1][1] - profile[0][1]) : wide;
  return Math.min(wide, tall) * length(m, 0);
}

// Somewhere inside a shape that sees all of its outline.
function hub(outline) {
  const n = outline.length;
  let area = 0,
    [x, y] = outline.reduce(([x, y], q) => [x + q[0] / n, y + q[1] / n], [0, 0]);
  const sides = outline.map(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % n],
      long = Math.hypot(bx - ax, by - ay) || 1;
    area += ax * by - bx * ay;
    return [ax, ay, (ay - by) / long, (bx - ax) / long];
  });
  const way = Math.sign(area);
  for (let tries = 0, still = false; tries < 200 && !still; tries++) {
    still = true;
    for (const [ax, ay, nx, ny] of sides) {
      const short = 0.001 - way * ((x - ax) * nx + (y - ay) * ny);
      if (short <= 0 || !(nx || ny)) continue;
      x += way * nx * short;
      y += way * ny * short;
      still = false;
    }
  }
  return [x, y];
}

// From side to side, which is how the press wants them.
const zigzag = (points, f) => {
  const n = points.length;
  for (let i = 0; i < n; i++) f(points[i % 2 ? n - (i + 1) / 2 : i / 2]);
};

// What a part is made of turns with it, and slides when it looks away.
function print(press, part, scale, [a, b]) {
  const { type, stuff, from, lie, p, r, points } = part,
    { m } = part.j;
  press.piece(part.plain || part.gloss ? 'bare' : stuff, part.plain ? 0 : depth(part));
  const wide = type === 'cap' ? 0 : part.wide;
  let slide = from * 7,
    across = span,
    along = span;
  if (wide) {
    const girth = tau * wide * scale;
    slide += girth * facing(m);
    // Three strands, whatever the size of the cord.
    if (stuff === 'cord') [across, along] = [girth, (8 * girth) / 3];
  }
  if (type === 'tube') {
    // Here it follows the line, with a round tip at both ends.
    const last = points.length - 1,
      R = r * length(m, 0);
    let dx = 0,
      dy = 1,
      far = from * 4;
    const row = ([x, y], w) => {
      for (const s of [-w, w])
        press.point(
          x + dy * s * R,
          y - dx * s * R,
          (slide + s * r * scale) / across,
          far / along,
          a * dy - b * dx,
          a * dx + b * dy,
          s,
          0,
          (r * scale) / across,
          0,
        );
    };
    points.forEach(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)],
        [bx, by] = points[Math.min(last, i + 1)],
        long = Math.hypot(bx - ax, by - ay);
      if (long > 1e-6) [dx, dy] = [(bx - ax) / long, (by - ay) / long];
      if (i) far += Math.hypot(x - ax, y - ay) * (scale / length(m, 0));
      const tip = (way) => [x + way * dx * R, y + way * dy * R];
      if (!i)
        for (const [k, w] of [
          [1, 0.1],
          [0.8, 0.6],
          [0.45, 0.9],
        ])
          row(tip(-k), w);
      row([x, y], 1);
      if (i === last)
        for (const [k, w] of [
          [0.45, 0.9],
          [0.8, 0.6],
          [1, 0.1],
        ])
          row(tip(k), w);
    });
    return;
  }
  const [px, py] = place(m, p);
  let turn = Math.hypot(m[3], m[4]) > 0.4 * length(m, 3) ? Math.atan2(m[4], m[3]) - Math.PI / 2 : 0;
  if (lie && stuff === 'wood') turn += Math.PI / 2;
  const cos = Math.cos(turn),
    sin = Math.sin(turn),
    high = type === 'ball' ? r[1] : 0;
  const point = ([x, y]) => {
    const s = (x - px) * cos + (y - py) * sin,
      t = (y - py) * cos - (x - px) * sin;
    press.point(
      x,
      y,
      (s + slide) / across,
      (t + from * 4) / along,
      a * cos + b * sin,
      b * cos - a * sin,
      wide ? s / (wide * length(m, 0)) : 0,
      high ? t / (high * length(m, 3)) : 0,
      wide ? (wide * scale) / across : 0,
      (high * scale) / along,
    );
  };
  if (type !== 'slab') return zigzag(points, point);
  part.hub ??= hub(part.outline);
  const middle = place(m, [p[0] + part.hub[0], p[1] + part.hub[1], p[2]]);
  for (let i = 0; i < points.length; i += 2) {
    point(points[i]);
    point(points[(i + 1) % points.length]);
    point(middle);
  }
  point(points[0]);
}

// ---- doors ----

// A door turns on its hinge and folds away at the end. solid.js turns the same ones.
export const swing = ({ door }) => ({ turn: (1 - door) * 1.5, size: clamp(door * 3) });

export function panel(c, { left, y, w, h, outline, motif }) {
  c.save();
  c.beginPath();
  polygon(c, outline);
  c.clip();
  c.fillStyle = motif.ground;
  c.fillRect(left, y, w, h);
  for (const [ink, points] of motif.shapes) {
    c.beginPath();
    polygon(
      c,
      points.map(([u, v]) => [left + u * w, y + v * h]),
    );
    c.fillStyle = ink;
    c.fill();
  }
  c.restore();
}

// Specks of ink that repeat. Below zero they are dark and above zero they are light.
function specks(c, tone, dark) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const image = new ImageData(384, 384);
  for (let o = 0; o < image.data.length; o += 4) {
    const t = tone(Math.random());
    image.data.set(t < 0 ? hex(dark) : [255, 250, 235], o);
    image.data[o + 3] = 255 * Math.abs(t);
  }
  canvas.getContext('2d').putImageData(image, 0, 0);
  return c.createPattern(canvas, 'repeat');
}

export function create(canvas) {
  const c = canvas.getContext('2d'),
    shadows = document.createElement('canvas').getContext('2d'),
    press = ink.create(shade);
  const dust = specks(c, (n) => (n - 0.5) ** 8 * (n < 0.5 ? -24 : 35), '#1e143c');
  let ratio, night, cover;

  // Everything at the same depth shares one scale and one offset.
  const near = ({ eye }, z) => eye.far / (eye.far + z);
  function plane(ctx, cabinet, z) {
    const { unit, eye } = cabinet,
      f = near(cabinet, z),
      k = unit * ratio;
    ctx.setTransform(k * f, 0, 0, -k * f, k * eye.x * (1 - f), -k * eye.y * (1 - f));
  }

  function wall(ctx, tile) {
    ctx.beginPath();
    polygon(ctx, tile.outline);
    ctx.closePath();
  }

  function horizon({ eye }, tile) {
    return eye.y + ((tile.y - eye.y) * eye.far) / (eye.far + tile.deep);
  }

  // Something that stays where it is, all of the same stuff.
  function sheet(name, outline, [a, b], u = 0, v = 0, fold = (x) => x) {
    if (!press) return;
    press.piece(name);
    zigzag(outline, ([x, y]) => press.point(fold(x), y, (x + u) / span, (y + v) / span, a, b));
  }

  const silhouette = (ctx, { parts }) => {
    for (const part of parts) if (!part.plain && part.only !== 'solid') cut(ctx, part, night);
  };

  // The frame and the character both stop the sun. Work out where their shadows
  // fall on the back wall, then on the floor.
  function cast(cabinet, tile) {
    const { sun, eye, unit } = cabinet,
      { creature, deep } = tile;
    const back = horizon(cabinet, tile),
      [a, b] = sun,
      s = shadows;
    const under = (above) => {
      plane(s, cabinet, 0);
      s.save();
      wall(s, tile);
      s.clip();
      s.beginPath();
      s.rect(tile.x - tile.w, back - 0.005, tile.w * 2, above ? tile.h : tile.y - back);
      s.clip();
    };
    const z = creature ? -creature.stand.z : 0,
      gap = deep - z;

    under(true);
    plane(s, cabinet, deep);
    s.translate(-a * deep, -b * deep);
    s.beginPath();
    s.rect(tile.x - 9, tile.y - 9, 18, 18);
    polygon(s, tile.outline);
    s.fill('evenodd');
    if (creature) {
      plane(s, cabinet, deep);
      s.translate(-a * gap, -b * gap);
      silhouette(s, creature);
    }
    s.restore();

    under(false);
    const f = near(cabinet, deep),
      on = (x) => eye.x + (x - eye.x) * f;
    s.beginPath();
    s.rect(tile.x - 9, tile.y - 9, 18, 18);
    const { left, right } = tile;
    polygon(s, [
      [left, tile.y],
      [right, tile.y],
      [on(right - a * deep), back],
      [on(left - a * deep), back],
    ]);
    s.fill('evenodd');
    if (creature) {
      const g = near(cabinet, z),
        x = creature.stand.x;
      const foot = eye.y + (tile.y - eye.y) * g,
        rise = (back - foot) / (b * gap);
      const start = eye.x + (x - eye.x) * g - f * x;
      const lean = (on(x - a * gap) - f * x - start) / (b * gap),
        k = unit * ratio;
      s.setTransform(k * f, 0, k * lean, -k * rise, k * (start - lean * tile.y), -k * (foot - rise * tile.y));
      silhouette(s, creature);
    }
    s.restore();
  }

  function character(cabinet, tile) {
    const { sun, unit, eye } = cabinet,
      { creature, scale, left, right, y, h } = tile,
      z = -creature.stand.z,
      f = near(cabinet, z);
    c.save();
    // Horns and hats may stick out, but not through a door.
    if (tile.door > 0) {
      plane(c, cabinet, 0);
      wall(c, tile);
      c.clip();
    }
    plane(c, cabinet, z);
    press?.from(f, eye.x * (1 - f), eye.y * (1 - f), tile.door > 0 ? [left, y, right, y + h] : undefined);
    const front = (part) => {
      const { p, profile, j } = part;
      const y = part.type === 'turned' ? p[1] + (profile[0][1] + profile[profile.length - 1][1]) / 2 : p[1];
      return place(j.m, [p[0], y, p[2]])[2] + part.key * length(j.m, 0);
    };
    const parts = creature.parts.filter(({ only }) => only !== 'solid');
    for (const part of parts) part.z = front(part);
    for (const part of parts.sort((p, q) => p.j.layer - q.j.layer || p.z - q.z)) {
      const { path, paint: painted, plain, gloss, stuff, type } = part;
      cut(c, part, part.ink);
      if (press) print(press, part, scale, sun);
      const shine = stuff === 'glaze' && !plain && !gloss && type !== 'tube' && depth(part) * unit > 9;
      if (!painted.length && !shine) continue;
      c.save();
      c.clip(path);
      paint(c, part);
      if (shine) {
        // The window, as it shows on something round: a long pane and a short one.
        const [x, y] = place(part.j.m, part.p),
          pane = new Path2D(),
          sides = new Path2D(),
          way = Math.atan2(sun[1], sun[0]),
          far = depth(part);
        for (const [a, b] of [
          [-0.75, 0.5],
          [0.66, 0.84],
        ])
          polygon(sides, [
            [x, y],
            [x + 9 * Math.cos(way + a), y + 9 * Math.sin(way + a)],
            [x + 9 * Math.cos(way + b), y + 9 * Math.sin(way + b)],
          ]);
        for (const k of [0.42, 0.7])
          pane.addPath(path, new DOMMatrix([1, 0, 0, 1, -k * far * sun[0], -k * far * sun[1]]));
        c.clip(sides);
        c.globalAlpha = 0.55;
        c.fillStyle = '#fffaeb';
        c.fill(pane, 'evenodd');
      }
      c.restore();
    }
    c.restore();
    press?.from();
  }

  function door(tile, sun) {
    const { turn, size } = swing(tile),
      edge = tile.hinge < 0 ? tile.left : tile.right,
      wide = Math.cos(turn) * size;
    c.save();
    c.translate(edge, 0);
    c.scale(wide, 1);
    c.translate(-edge, 0);
    panel(c, tile);
    wall(c, tile);
    c.fillStyle = night;
    c.globalAlpha = shade * Math.sin(turn);
    c.fill();
    c.restore();
    sheet('wood', tile.outline, sun, tile.col * 2.3, tile.row * 1.7, (x) => edge + (x - edge) * wide);
  }

  function size(w, h, dpr) {
    ratio = dpr;
    for (const layer of [canvas, shadows.canvas]) {
      layer.width = Math.round(w * dpr);
      layer.height = Math.round(h * dpr);
    }
    for (const ctx of [c, shadows]) ctx.lineCap = ctx.lineJoin = 'round';
    press?.resize(canvas.width, canvas.height);
  }

  return {
    size,
    rest: () => size(1, 1, 1),
    load({ inks }) {
      if (night === inks.night) return;
      night = inks.night;
      // A shadow is one more ink, and it never covers everything.
      cover = specks(shadows, (n) => (n < 0.92 ? -1 : 0), night);
    },
    add() {},
    draw(cabinet) {
      const { inks, tiles, sun, unit, w, h } = cabinet;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = inks.frame;
      c.fillRect(0, 0, canvas.width, canvas.height);
      shadows.setTransform(1, 0, 0, 1, 0, 0);
      shadows.clearRect(0, 0, canvas.width, canvas.height);
      shadows.fillStyle = night;
      const open = tiles.filter((tile) => tile.door < 1);
      for (const tile of open) {
        for (const part of tile.creature.parts) if (part.only !== 'solid') trace(part, unit * ratio);
        const back = horizon(cabinet, tile);
        plane(c, cabinet, 0);
        c.save();
        wall(c, tile);
        c.clip();
        c.fillStyle = tile.wall;
        c.fillRect(tile.x - tile.w, tile.y - 1, tile.w * 2, tile.h + 2);
        c.fillStyle = blend(tile.wall, night, 0.17);
        c.fillRect(tile.x - tile.w, tile.y - 1, tile.w * 2, back - tile.y + 1);
        c.restore();
        sheet('plaster', tile.outline, sun);
        cast(cabinet, tile);
      }
      const fine = tooth * ratio,
        page = [0, 0, canvas.width / fine, canvas.height / fine];
      shadows.setTransform(fine, 0, 0, fine, 0, 0);
      shadows.globalCompositeOperation = 'destination-in';
      shadows.fillStyle = cover;
      shadows.fillRect(...page);
      shadows.globalCompositeOperation = 'source-over';
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = shade;
      c.drawImage(shadows.canvas, 0, 0);
      c.globalAlpha = 1;
      for (const tile of open) character(cabinet, tile);
      plane(c, cabinet, 0);
      for (const tile of tiles) if (tile.door > 0) door(tile, sun);
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (press) c.drawImage(press.print({ w: w / unit, h: h / unit, sun, night, tooth: fine }), 0, 0);
      c.setTransform(fine, 0, 0, fine, 0, 0);
      c.fillStyle = dust;
      c.fillRect(...page);
    },
  };
}
