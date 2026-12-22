// One sculpture, two hands. A creature is a list of joints and solid parts:
// flat.js cuts their outlines out of ink and solid.js turns them into geometry.
// Units are cells. The floor is y = 0, up is positive and +z looks at you.
export const tau = Math.PI * 2;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
// Up at a, down at b. The workhorse of every trick.
export const during = (t, a, b, rise = 0.18, fall = rise) =>
  ease((t - a) / rise) * (1 - ease((t - b + fall) / fall));
// From 0 to 1 with a springy landing.
export const boing = (t, speed = 14, damp = 5) =>
  t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(speed * t);

// Outlines. A corner is [x, y, radius], so a disc, a pill, a leaf and a quarter
// circle are all the same four corners with different radii.
export function poly(corners, open = false) {
  const out = [];
  const n = corners.length;
  corners.forEach(([x, y, round = 0], i) => {
    const [px, py, before = 0] = corners[(i + n - 1) % n],
      [nx, ny, after = 0] = corners[(i + 1) % n];
    const a = Math.hypot(px - x, py - y),
      b = Math.hypot(nx - x, ny - y);
    if (!round || !a || !b || (open && (i === 0 || i === n - 1))) return out.push([x, y]);
    const ux = (px - x) / a,
      uy = (py - y) / a,
      vx = (nx - x) / b,
      vy = (ny - y) / b;
    const half = Math.acos(clamp(ux * vx + uy * vy, -1, 1)) / 2;
    // Two round corners share the side between them.
    const cut = Math.min(
        round / Math.tan(half),
        (a * round) / (round + before),
        (b * round) / (round + after),
      ),
      r = cut * Math.tan(half);
    const mx = ux + vx,
      my = uy + vy,
      far = r / Math.sin(half) / (Math.hypot(mx, my) || 1);
    const cx = x + mx * far,
      cy = y + my * far;
    const from = Math.atan2(y + uy * cut - cy, x + ux * cut - cx);
    let sweep = Math.atan2(y + vy * cut - cy, x + vx * cut - cx) - from;
    sweep -= tau * Math.round(sweep / tau);
    const steps = Math.max(2, Math.ceil(Math.abs(sweep) / 0.13));
    for (let j = 0; j <= steps; j++) {
      const t = from + (sweep * j) / steps;
      out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
    }
  });
  return out;
}

// A smooth line through a few points, in any number of dimensions.
export function curve(points, n = 24) {
  const last = points.length - 1;
  return Array.from({ length: n + 1 }, (_, i) => {
    const at = (i / n) * last,
      k = Math.min(last - 1, Math.floor(at)),
      t = at - k;
    const [a, b, c, d] = [-1, 0, 1, 2].map((o) => points[clamp(k + o, 0, last)]);
    return b.map(
      (_, j) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3),
    );
  });
}

// Evenly spaced points along a line, so that seams and stripes keep their size.
export function resample(points, n, closed = false) {
  const line = closed ? [...points, points[0]] : points;
  const at = [0];
  for (let i = 1; i < line.length; i++)
    at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = at[at.length - 1];
  let k = 1;
  return Array.from({ length: closed ? n : n + 1 }, (_, i) => {
    const d = (i / n) * total;
    while (k < line.length - 1 && at[k] < d) k++;
    const t = clamp((d - at[k - 1]) / (at[k] - at[k - 1] || 1));
    return [mix(line[k - 1][0], line[k][0], t), mix(line[k - 1][1], line[k][1], t)];
  });
}

export const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const blend = (a, b, t) => {
  const from = hex(a),
    to = hex(b);
  return (
    '#' +
    from
      .map((x, i) =>
        Math.round(mix(x, to[i], t))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};

// ---- joints ----

// A joint's world matrix is three axes and a position: twelve numbers.
export function settle(j) {
  const { m } = j;
  const cx = Math.cos(j.rx),
    sx = Math.sin(j.rx),
    cy = Math.cos(j.ry),
    sy = Math.sin(j.ry),
    cz = Math.cos(j.rz),
    sz = Math.sin(j.rz);
  // Pitch first, then turn, then roll.
  const l = [
    [cz * cy * j.sx, sz * cy * j.sx, -sy * j.sx],
    [(cz * sy * sx - sz * cx) * j.sy, (sz * sy * sx + cz * cx) * j.sy, cy * sx * j.sy],
    [(cz * sy * cx + sz * sx) * j.sz, (sz * sy * cx - cz * sx) * j.sz, cy * cx * j.sz],
    [j.x, j.y, j.z],
  ];
  const p = j.parent?.m;
  for (let c = 0; c < 4; c++) {
    const [x, y, z] = l[c];
    for (let r = 0; r < 3; r++)
      m[c * 3 + r] = p ? p[r] * x + p[3 + r] * y + p[6 + r] * z + (c === 3 ? p[9 + r] : 0) : l[c][r];
  }
}

export const place = (m, [x, y, z]) => [
  m[0] * x + m[3] * y + m[6] * z + m[9],
  m[1] * x + m[4] * y + m[7] * z + m[10],
  m[2] * x + m[5] * y + m[8] * z + m[11],
];

// Points all over a part, to know how much room it takes.
export function touch({ type, p, r, profile, outline, line, deep = type === 'ball' ? r[2] / r[0] : 1 }) {
  if (line) return line;
  if (outline) return outline.map(([x, y]) => [p[0] + x, p[1] + y, p[2]]);
  const rings = (profile ?? []).filter((_, i) => i % 4 === 0);
  return rings.flatMap(([wide, y]) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * tau;
      return [p[0] + wide * Math.cos(a), p[1] + y, p[2] + wide * deep * Math.sin(a)];
    }),
  );
}

// ---- painted patterns ----

// Patterns are polygons on a turned surface: u goes once around it, from the
// front, and v climbs from the bottom to the top.
const strip = (u0, v0, u1, v1) => [
  [u0, v0],
  [u1, v0],
  [u1, v1],
  [u0, v1],
];

export const patterns = {
  patch: (part, { u, v, rx, ry }) => [spot(part, u, v, rx, ry, 40)],
  belt: (_, { u0, u1, from = 0, to = 1 }) => [strip(u0, from, u1, to)],
  dip: (_, { to = 0.4 }) => [strip(-0.5, 0, 0.5, to)],
  bands: (_, { n = 4, from = 0, to = 1 }) =>
    Array.from({ length: n }, (_, i) => {
      const step = (to - from) / (n * 2 - 1);
      return strip(-0.5, from + 2 * i * step, 0.5, from + (2 * i + 1) * step);
    }),
  gores: (_, { n = 8, from = 0, to = 1 }) =>
    Array.from({ length: n }, (_, i) => strip((i + 0.25) / n - 0.5, from, (i + 0.75) / n - 0.5, to)),
  checks: (_, { n = 12, rows = 5, from = 0, to = 1 }) => {
    const out = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i += 2)
        out.push(
          strip(
            (i + (j % 2)) / n - 0.5,
            mix(from, to, j / rows),
            (i + 1 + (j % 2)) / n - 0.5,
            mix(from, to, (j + 1) / rows),
          ),
        );
    return out;
  },
  dots: (part, { n = 10, rows = 4, from = 0.1, to = 0.9, r = 0.035 }) => {
    const out = [];
    for (let j = 0; j < rows; j++) {
      const v = mix(from, to, (j + 0.5) / rows);
      // Fewer of them fit close to the poles.
      const some = Math.min(n, Math.floor((tau * ring(part, v)[0]) / (r * 2.7)));
      for (let i = 0; i < some; i++) out.push(spot(part, (i + (j % 2) / 2) / some - 0.5, v, r));
    }
    return out;
  },
  // Overlapping feathers. The last polygon of each row hides the tops of the next.
  scales: (_, { n = 12, rows = 4, from = 0.08, to = 0.6 }) => {
    const out = [],
      high = (to - from) / rows;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const u = (i + (j % 2) / 2) / n - 0.5,
          v = from + (j + 1) * high;
        out.push(
          Array.from({ length: 13 }, (_, k) => {
            const a = Math.PI * (1 + k / 12);
            return [u + (0.43 / n) * Math.cos(a), v + high * 0.86 * Math.sin(a)];
          }),
        );
      }
    return out;
  },
  zigzag: (_, { n = 10, from = 0.3, to = 0.5 }) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const u = i / n - 0.5;
      out.push([
        [u, from],
        [u + 0.5 / n, to],
        [u + 1 / n, from],
      ]);
    }
    return out;
  },
  // Quarter circles, turned at random. The oldest tile in the book.
  quarters: (_, { n = 10, rows = 4, from = 0.05, to = 0.95, rng }) => {
    const out = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const turn = rng.ri(0, 3),
          corner = [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ][turn];
        const arc = Array.from({ length: 9 }, (_, k) => {
          const a = (turn + k / 8) * (Math.PI / 2);
          return [corner[0] + Math.cos(a), corner[1] + Math.sin(a)];
        });
        out.push([corner, ...arc].map(([x, y]) => [(i + x) / n - 0.5, mix(from, to, (j + y) / rows)]));
      }
    return out;
  },
};

// The radius and height of a turned part at v, and how long its side is.
export function ring(part, v) {
  const at = clamp(v) * (part.profile.length - 1),
    k = Math.min(part.profile.length - 2, Math.floor(at));
  const a = part.profile[k],
    b = part.profile[k + 1];
  return [mix(a[0], b[0], at - k), mix(a[1], b[1], at - k)];
}

export function spot(part, u, v, rx, ry = rx, n = 20) {
  const [r] = ring(part, v);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * tau;
    return [u + (rx * Math.cos(a)) / (tau * Math.max(r, rx)), v + (ry * Math.sin(a)) / part.side];
  });
}

// ---- parts ----

const semicircle = Array.from({ length: 25 }, (_, i) => {
  const a = (i / 24 - 0.5) * Math.PI;
  return [Math.cos(a), Math.sin(a)];
});

export function kit(rng, inks, stuff) {
  // What the next parts are made of, and where the first one is cut from.
  const wear = (next) => (stuff = next);
  const start = rng.r(0, 1);

  const joints = [],
    parts = [],
    eyes = [];

  function joint(parent, x = 0, y = 0, z = 0, more) {
    const j = { parent, x, y, z, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1, m: new Float32Array(12) };
    j.layer = parent?.layer ?? 0;
    joints.push(Object.assign(j, more));
    return j;
  }
  // The stand leans towards whoever is looking. The poses only move what is on it.
  const stand = joint(null),
    root = joint(stand);

  function add(part, more) {
    // The key nudges a part to the front or back of the flat drawing. Each part is
    // cut from another place of its stuff.
    const from = (start + parts.length * 0.618) % 1;
    parts.push(Object.assign(part, { paint: [], key: 0, stuff, from }, more));
    return part;
  }

  // An ellipsoid, or a rounded box when its corners grow.
  function ball(j, p, r, ink, more) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
    const profile = semicircle.map(([a, b]) => [a * rx, b * ry]);
    return add(
      { type: 'ball', j, p, r: [rx, ry, rz], corner: 2, ink, profile, wide: rx, side: ry * Math.PI },
      more,
    );
  }
  const box = (j, p, r, ink, more) => ball(j, p, r, ink, { corner: 7, ...more });

  // A solid of revolution from [radius, height] corners. deep squashes its z.
  function turned(j, p, corners, ink, { deep = 1, smooth = false, ...more } = {}) {
    const line = smooth ? curve(corners, 60) : poly(corners, true);
    const profile = resample(line, 36);
    let side = 0,
      turn = 0,
      convex = true;
    for (let i = 1; i < profile.length; i++) {
      const [a, b] = [profile[i - 1], profile[i]];
      side += Math.hypot(b[0] - a[0], b[1] - a[1]);
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (i > 1 && angle < turn - 0.02) convex = false;
      turn = angle;
    }
    const wide = Math.max(...profile.map(([r]) => r));
    return add({ type: 'turned', j, p, profile, wide, side, deep, convex, ink }, more);
  }

  // A board cut to an outline, with soft edges.
  function slab(j, p, corners, ink, { thick = 0.05, ...more } = {}) {
    const outline = resample(poly(corners), 56, true);
    const [wide, high] = [0, 1].map((i) => {
      const at = outline.map((q) => q[i]);
      return Math.max(...at) - Math.min(...at);
    });
    // The grain runs along a board.
    return add({ type: 'slab', j, p, outline, thick, ink, lie: wide > high }, more);
  }

  function tube(j, points, r, ink, { n = 20, ...more } = {}) {
    const line = points.length > 2 ? curve(points, n) : points;
    const side = line.reduce(
      (sum, q, i) => sum + (i && Math.hypot(...q.map((x, k) => x - line[i - 1][k]))),
      0,
    );
    return add({ type: 'tube', j, p: line[line.length >> 1], line, r, wide: r, side, ink }, more);
  }

  // Half a shell, hinged across the eye.
  const lid = (j, r, ink, up) =>
    add({ type: 'lid', j, p: [0, 0, 0], r, wide: r, side: (r * Math.PI) / 2, up, ink }, { key: r * 1.5 });

  // A round patch of a ball, as wide as an angle.
  const cap = (j, r, wide, ink, key) =>
    add({ type: 'cap', j, p: [0, 0, r * Math.cos(wide)], r, wide, ink, gloss: 1, plain: 1 }, { key });

  // The pupil slides over the ball. The ball can leave its socket, but the lids stay.
  function eye(j, p, r, { iris, lids = inks.a, size = 0.6, open = 1 } = {}) {
    const socket = joint(j, ...p);
    const globe = joint(socket),
      gaze = joint(globe),
      top = joint(socket),
      low = joint(socket);
    ball(globe, [0, 0, 0], r, inks.white, { gloss: 1 });
    if (iris) cap(gaze, r * 1.012, size + 0.27, iris, r * 0.1);
    cap(gaze, r * 1.024, size, inks.dark, r * 0.2);
    // The glint belongs to the sun, so it only follows half way. solid.js has a real one.
    const spark = joint(globe);
    ball(spark, [-r * 0.2, r * 0.22, r * 0.88], r * 0.13, inks.white, {
      plain: 1,
      only: 'flat',
      key: r * 0.3,
    });
    lid(top, r * 1.07, lids, 1);
    lid(low, r * 1.07, lids, -1);
    const e = { socket, globe, gaze, spark, top, low, r, open, x: 0, y: 0 };
    eyes.push(e);
    return e;
  }

  function paint(part, name, ink, { x, y, ...o } = {}) {
    if (x !== undefined) [o.u, o.v] = at(part, x, y);
    // Straight edges have to bend with the surface, so they get points of their own.
    for (const shape of patterns[name](part, { rng, ...o }))
      part.paint.push({
        ink,
        points: shape.flatMap(([u, v], i) => {
          const [a, b] = shape[(i + 1) % shape.length];
          const n = Math.max(1, Math.ceil(Math.max(Math.abs(a - u) / 0.03, Math.abs(b - v) / 0.06)));
          return Array.from({ length: n }, (_, k) => [mix(u, a, k / n), mix(v, b, k / n)]);
        }),
      });
    return part;
  }

  // The point of a turned part that is seen at x, y from the front: u, v and its z.
  function at(part, x, y) {
    const { p, r, profile, deep = r ? r[2] / r[0] : 1 } = part;
    let wide = 1e-6,
      v = 0;
    for (let i = 1; i < profile.length; i++) {
      const [a, b] = [profile[i - 1], profile[i]];
      const t = (y - p[1] - a[1]) / (b[1] - a[1] || 1),
        far = mix(a[0], b[0], t);
      if (t >= 0 && t <= 1 && far > wide) [wide, v] = [far, (i - 1 + t) / (profile.length - 1)];
    }
    const s = clamp((x - p[0]) / wide, -1, 1);
    return [Math.asin(s) / tau, v, p[2] + deep * wide * Math.sqrt(1 - s * s)];
  }
  const front = (part, x, y) => at(part, x, y)[2];

  return {
    rng,
    inks,
    stand,
    root,
    joints,
    parts,
    eyes,
    joint,
    wear,
    ball,
    box,
    turned,
    slab,
    tube,
    eye,
    paint,
    at,
    front,
  };
}
