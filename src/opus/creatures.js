import { blend, boing, clamp, during, ease, mix, tau } from './kit.js';

// Every creature is built once, from the same few shapes, and poses itself from the
// notes in `m`: where it looks (x, y), how it sways and how far it is into its trick
// (q, in seconds, or -1). The trick is what it does when you tap it.

// ---- shapes ----

// Points, or corners with a radius, written as 'x y r, x y r'. The side flips x.
const path = (text, side = 1) =>
  text.split(', ').map((point) => point.split(' ').map((n, i) => (i ? +n : side * n)));

const leaf = (w, h) => [
  [0, 0],
  [w / 2, h * 0.36, w * 0.9],
  [0, h],
  [-w / 2, h * 0.36, w * 0.9],
];
const disc = (r) => [
  [-r, -r, r],
  [r, -r, r],
  [r, r, r],
  [-r, r, r],
];
const half = (r) => [
  [-r, 0],
  [r, 0],
  [r, r, r],
  [-r, r, r],
];
const cone = (r, h, tip = 0.006) => [
  [0, 0],
  [r, 0, Math.min(r * 0.2, 0.012)],
  [tip, h, tip],
  [0, h],
];
// Part of a ball, from one angle to another.
const arc = (r, y, from, to) =>
  Array.from({ length: 17 }, (_, i) => {
    const a = mix(from, to, i / 16);
    return [r * Math.cos(a), y + r * Math.sin(a)];
  });
const pill = (r, h) => [
  [0, 0],
  [r, 0, r],
  [r, h, r],
  [0, h],
];
const drum = (r, h, soft = 0.03) => [
  [0, 0],
  [r, 0, soft],
  [r, h, soft],
  [0, h],
];

// ---- faces ----

function mouth(k, j, part, x, y, w, kind) {
  const { inks, rng } = k;
  const at = (dx, dy, out = 0.002) => [x + dx, y + dy, k.front(part, x + dx, y + dy) + out];
  const bow = { smile: 0.42, line: 0, frown: -0.34, fang: 0.16, teeth: 0.12 }[kind] ?? 0;
  if (kind === 'oh')
    return k.ball(j, at(0, 0, -0.012), [w * 0.34, w * 0.42, 0.02], inks.dark, { plain: 1, key: 0.02 });
  const line = Array.from({ length: 9 }, (_, i) => {
    const t = i / 4 - 1;
    return at(t * w, -bow * w * (1 - t * t));
  });
  k.tube(j, line, Math.max(0.0065, w * 0.09), inks.dark, { key: 0.02 });
  const tooth = (dx, r) => {
    const [tx, ty, tz] = at(dx * w, -bow * w * (1 - dx * dx) - r);
    k.slab(
      j,
      [tx, ty, tz],
      [
        [-r, r, r * 0.3],
        [r, r, r * 0.3],
        [r * 0.7, -r, r * 0.7],
        [-r * 0.7, -r, r * 0.7],
      ],
      inks.white,
      {
        thick: 0.016,
        key: 0.03,
        plain: 1,
      },
    );
  };
  if (kind === 'fang') tooth(rng.pick([-0.5, 0.5]), w * 0.2);
  if (kind === 'teeth') for (const i of [-0.27, 0.27]) tooth(i, w * 0.24);
}

const moods = ['smile', 'smile', 'line', 'line', 'frown', 'fang', 'teeth', 'oh'];

// Big eyes, far apart, over a small mouth. R is how wide the face is.
function face(
  k,
  j,
  part,
  { y, R, count = k.rng.pick([1, 2, 2, 2, 2, 3]), lids = k.inks.a, kind = k.rng.pick(moods), drop = 0.66 },
) {
  const { rng } = k,
    { iris } = k.inks;
  const open = rng.pick([1, 1, 1, 0.72, 0.5]);
  const put = (x, up, r) =>
    k.eye(j, [x, y + up, k.front(part, x, y + up) - r * 0.35], r, { lids, iris, open });
  if (count === 1) put(0, 0, R * 0.52);
  if (count === 2) {
    const r = R * rng.r(0.32, 0.41),
      odd = rng.chance(0.3) ? rng.r(0.66, 0.8) : 1;
    put(-R * 0.47, 0, r);
    put(R * 0.47, 0, r * odd);
  }
  if (count === 3) {
    put(-R * 0.54, -R * 0.06, R * 0.26);
    put(0, R * 0.18, R * 0.3);
    put(R * 0.54, -R * 0.06, R * 0.26);
  }
  if (kind) mouth(k, j, part, 0, y - R * drop, R * rng.r(0.18, 0.28), kind);
}

// Something on top of the head. It sways a little after the head does.
const crests = {
  horns(k, j, y, R, z) {
    for (const s of [-1, 1]) {
      const h = k.joint(j, s * R * 0.55, y - R * 0.22, z, { rz: -s * 0.42 });
      const horn = k.turned(h, [0, 0, 0], cone(R * 0.18, R * 0.66), k.inks.white);
      k.paint(horn, 'bands', k.inks.c, { n: 3, from: 0.3, to: 0.95 });
    }
  },
  ears(k, j, y, R, z) {
    for (const s of [-1, 1]) {
      const e = k.joint(j, s * R * 0.42, y - R * 0.14, z - 0.02);
      k.slab(e, [0, 0, 0], leaf(R * 0.44, R * 1.1), k.inks.a, { thick: 0.045 });
      k.slab(e, [0, R * 0.16, 0.022], leaf(R * 0.2, R * 0.7), k.inks.c, { thick: 0.012 });
      k.live((m) => (e.rz = -s * 0.16 + m.sway * 0.8 + 0.04 * Math.sin(m.t * 1.7 + s)));
    }
  },
  rounds(k, j, y, R, z) {
    for (const s of [-1, 1]) {
      const e = k.joint(j, s * R * 0.7, y - R * 0.2, z - 0.03);
      k.slab(e, [0, 0, 0], disc(R * 0.33), k.inks.b, { thick: 0.06 });
      k.slab(e, [0, 0, 0.03], disc(R * 0.17), k.inks.c, { thick: 0.012 });
      k.live((m) => (e.rz = m.sway * 0.5));
    }
  },
  antennae(k, j, y, R, z) {
    const n = k.rng.pick([1, 2, 2]);
    for (let i = 0; i < n; i++) {
      const s = n === 1 ? 0 : i * 2 - 1;
      const e = k.joint(j, s * R * 0.3, y - 0.02, z);
      k.tube(
        e,
        [
          [0, 0, 0],
          [0, R * 0.62, 0],
        ],
        0.009,
        k.inks.dark,
      );
      k.ball(e, [0, R * 0.68, 0], R * 0.15, k.inks.c);
      k.live((m) => (e.rz = -s * 0.32 + m.sway * 1.5 + 0.07 * Math.sin(m.t * 2.3 + i * 2)));
    }
  },
  sprout(k, j, y, R, z) {
    const e = k.joint(j, 0, y - 0.02, z);
    k.tube(
      e,
      [
        [0, 0, 0],
        [0, R * 0.34, 0],
      ],
      0.012,
      k.inks.leaf,
    );
    for (const s of [-1, 1]) {
      const l = k.joint(e, 0, R * 0.32, 0);
      k.slab(l, [0, 0, 0], leaf(R * 0.36, R * 0.66), k.inks.leaf, { thick: 0.03 });
      k.live((m) => (l.rz = -s * (1.05 + 0.1 * Math.sin(m.t * 2)) + m.sway));
    }
    k.live((m) => (e.rz = m.sway * 0.8));
  },
  hat(k, j, y, R, z) {
    const e = k.joint(j, 0, y - R * 0.1, z);
    const party = k.turned(e, [0, 0, 0], cone(R * 0.44, R * 0.95), k.inks.c);
    k.paint(party, 'bands', k.inks.white, { n: 3, from: 0.34, to: 0.86 });
    k.ball(e, [0, R * 0.98, 0], R * 0.12, k.inks.white);
    k.live((m) => (e.rz = -0.12 + m.sway * 0.35));
  },
  crown(k, j, y, R, z) {
    const e = k.joint(j, 0, y - R * 0.12, z);
    k.turned(e, [0, 0, 0], drum(R * 0.42, R * 0.2, 0.01), k.inks.c);
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * tau;
      const p = [Math.sin(t) * R * 0.34, R * 0.16, Math.cos(t) * R * 0.34];
      k.turned(e, p, cone(R * 0.15, R * 0.34), k.inks.c);
    }
  },
  comb(k, j, y, R, z) {
    for (const [i, r] of [0.2, 0.27, 0.2].entries())
      k.ball(j, [(i - 1) * R * 0.3, y + R * (r - 0.12), z], [R * r, R * r, R * 0.14], k.inks.c);
  },
  propeller(k, j, y, R, z) {
    k.tube(
      j,
      [
        [0, y - 0.03, z],
        [0, y + R * 0.3, z],
      ],
      0.012,
      k.inks.dark,
    );
    const e = k.joint(j, 0, y + R * 0.32, z);
    for (const s of [-1, 1]) {
      const l = k.joint(e, 0, 0, 0, { rz: (-s * Math.PI) / 2 });
      k.slab(l, [0, 0, 0], leaf(R * 0.3, R * 0.72), s < 0 ? k.inks.c : k.inks.b, { thick: 0.02 });
    }
    k.ball(e, [0, 0, 0], R * 0.1, k.inks.dark);
    k.live((m) => (e.ry = m.t * 2.2 + 2 * tau * ease(m.q / 2)));
  },
};
const crest = (k, j, y, R, kind = k.rng.pick(Object.keys(crests)), z = 0) => crests[kind](k, j, y, R, z);

const pattern = (k, part, ink, o) => {
  const name = o.name ?? k.rng.pick(['dip', 'bands', 'gores', 'checks', 'dots', 'zigzag', 'quarters']);
  const n = { bands: 3, gores: 9, checks: 12, dots: 11, zigzag: 12, quarters: 10, scales: 11 }[name];
  k.paint(part, name, ink, { n, ...o });
};

// Beads on a string. Each one sits where path(t) says.
function beads(k, j, n, [r0, r1], inks, more) {
  const list = Array.from({ length: n }, (_, i) => {
    const b = k.joint(j);
    k.ball(b, [0, 0, 0], mix(r0, r1, i / (n - 1)), inks[i % inks.length], more);
    return b;
  });
  return (path) => list.forEach((b, i) => ([b.x, b.y, b.z = 0] = path(i / (n - 1), i)));
}

// ---- one cell ----

const small = {
  // A tumbler. Push it and it comes back.
  tumbler: {
    time: 4,
    stuff: ['wood', 'wood', 'glaze', 'clay'],
    make(k) {
      const { a, b } = k.inks,
        R = 0.34;
      const body = k.joint(k.root, 0, R);
      const [shape, y, wide, top] = k.rng.pick([
        [
          [
            [0, -R],
            [R, -R, R],
            [R, 0.4, R],
            [0, 0.4],
          ],
          0.12,
          0.31,
          0.4,
        ],
        [
          [
            [0, -R],
            [R, -R, R],
            [R * 0.9, 0.12, 0.3],
            [0.09, 0.46, 0.09],
            [0, 0.46],
          ],
          0.05,
          0.29,
          0.44,
        ],
        [
          [[0, -R], ...arc(R, 0, -1.45, 0.853), ...arc(0.225, 0.28, -0.107, 1.5), [0, 0.505]],
          0.28,
          0.225,
          0.505,
        ],
      ]);
      const trunk = k.turned(body, [0, 0, 0], shape, a);
      pattern(k, trunk, b, { from: 0.06, to: 0.4, rows: 3 });
      face(k, body, trunk, { y, R: wide });
      crest(k, body, top, wide * 0.8);
      return (m) => {
        const push = m.q < 0 ? 0 : 0.72 * Math.exp(-0.75 * m.q) * Math.sin(6.4 * m.q) * ease(m.q * 6);
        body.rz = 0.05 * Math.sin(m.t * 1.4) + push + m.sway * 0.25;
        body.x = -body.rz * R;
        body.ry = m.x * 0.35;
      };
    },
  },

  // The one trick every owl knows.
  owl: {
    time: 2.4,
    stuff: ['glaze', 'glaze', 'wood'],
    make(k) {
      const { a, b, c, dark, white } = k.inks;
      const body = k.joint(k.root);
      const trunk = k.turned(body, [0, 0.03, 0], path('0 0, .2 0 .05, .33 .24 .2, .26 .52 .12, 0 .52'), a);
      k.paint(trunk, 'scales', b, { n: 11, rows: 4, from: 0.2, to: 0.68 });
      for (const s of [-1, 1]) {
        const wing = k.joint(body, s * 0.25, 0.46, 0.15, { ry: s * 0.85 });
        k.turned(wing, [0, -0.36, 0], path('0 0, .12 .16 .14, .09 .36 .09, 0 .36'), b, {
          deep: 0.45,
          key: 0.1,
        });
        k.live((m) => (wing.rz = s * (0.16 + 0.05 * Math.sin(m.t * 1.6) + m.joy * 0.9)));
        k.ball(body, [s * 0.11, 0.035, 0.16], [0.075, 0.035, 0.09], c);
      }
      const head = k.joint(body, 0, 0.58);
      const skull = k.ball(head, [0, 0, 0], [0.31, 0.225, 0.26], a);
      for (const s of [-1, 1]) {
        const x = s * 0.135;
        k.paint(skull, 'patch', white, { x, y: 0.01, rx: 0.155, ry: 0.15 });
        k.eye(head, [x, 0.01, k.front(skull, x, 0.01) - 0.02], 0.1, {
          iris: c,
          lids: b === dark ? a : b,
          size: 0.52,
        });
        const tuft = k.joint(head, s * 0.2, 0.14, 0);
        k.slab(tuft, [0, 0, 0], leaf(0.13, 0.2), b, { thick: 0.05 });
        k.live((m) => (tuft.rz = -s * 0.5 + m.sway * 0.4));
      }
      k.slab(head, [0, -0.06, 0.29], path('-.04 .02 .03, .04 .02 .03, 0 -.09 .01'), c, { thick: 0.07 });
      return (m) => {
        head.ry = m.x * 0.7 + tau * ease((m.q - 0.35) / 1.25) - 0.35 * during(m.q, 0, 0.45);
        head.rx = -m.y * 0.25;
        head.rz = m.tilt;
        head.y = 0.58 + 0.012 * Math.sin(m.t * 1.9) - 0.03 * during(m.q, 0, 0.4);
      };
    },
  },

  // One inside another inside another.
  doll: {
    time: 5,
    stuff: 'wood',
    make(k) {
      const { rng } = k;
      const levels = [];
      [k.inks, ...k.inks.others(2)].forEach((inks, i) => {
        const s = i ? 0.72 : 0.92;
        const j = k.joint(i ? levels[i - 1].base : k.root, 0, i ? 0.02 : 0, 0, {
          sx: s,
          sy: s,
          sz: s,
          layer: -i,
        });
        const low = k.turned(j, [0, 0, 0], path('0 0, .23 0 .05, .33 .2 .18, .29 .36'), inks.a);
        k.paint(low, rng.pick(['dots', 'quarters', 'scales', 'zigzag', 'gores']), inks.b, {
          n: 11,
          rows: 3,
          from: 0.36,
          to: 0.97,
        });
        const top = k.joint(j, 0, 0.36);
        const hood = k.turned(top, [0, 0, 0], path('.29 0, .235 .12 .12, .24 .46 .24, 0 .46'), inks.b, {
          key: 0.02,
        });
        k.paint(hood, 'patch', inks.white, { x: 0, y: 0.245, rx: 0.17, ry: 0.15 });
        for (const x of [-0.082, 0.082])
          k.eye(top, [x, 0.265, k.front(hood, x, 0.265) - 0.024], 0.068, { iris: inks.c, lids: inks.b });
        mouth(k, top, hood, 0, 0.17, 0.035, rng.pick(['smile', 'line', 'oh', 'fang']));
        levels.push({ base: j, top });
      });
      return ({ q, x, sway }) => {
        levels.forEach(({ base, top }, i) => {
          const from = 0.2 + i * 0.75,
            to = 4.7 - i * 0.7;
          const open = i < 2 ? boing((q - from) * 0.8, 11, 6) * (1 - ease((q - to + 0.3) / 0.3)) : 0;
          top.y = 0.36 + open * [0.23, 0.22, 0][i];
          top.rz = open * [0.16, -0.24, 0][i];
          base.ry = x * 0.5 + (i ? 0.35 * Math.sin(q * 4 + i) * during(q, from - 0.5, to) : 0);
          base.rz = sway * 0.1;
        });
      };
    },
  },

  // Nobody has ever seen all of it.
  egg: {
    time: 4.4,
    stuff: 'glaze',
    make(k) {
      const { rng } = k,
        { a, b, c, dark, white } = k.inks;
      const [shell, mark, skin] = rng.pick([
        [white, a, b],
        [a, b, c],
      ]);
      const nest = k.joint(k.root, 0, 0, 0, { sx: 0.94, sy: 0.94, sz: 0.94 });
      const low = k.turned(nest, [0, 0, 0], path('0 0, .15 .005, .26 .1, .305 .25, .295 .38'), shell, {
        smooth: true,
        key: 0.3,
      });
      pattern(k, low, mark, {
        name: rng.pick(['dots', 'bands', 'scales', 'quarters']),
        from: 0.25,
        to: 0.8,
        rows: 2,
      });
      k.paint(low, 'zigzag', dark, { n: 11, from: 1, to: 0.87 });
      k.ball(nest, [0, 0.36, 0], [0.285, 0.1, 0.27], dark, { plain: 1, key: -0.3 });
      k.wear('clay');
      const body = k.joint(nest, 0, 0.36);
      const skull = k.ball(body, [0, 0, 0], [0.235, 0.25, 0.225], skin);
      face(k, body, skull, { y: 0.075, R: 0.21, lids: skin, count: rng.pick([1, 2, 2, 3]) });
      const wings = [-1, 1].map((s) => {
        const w = k.joint(body, s * 0.2, 0, 0.06);
        k.slab(w, [0, 0, 0], leaf(0.13, 0.26), skin, { thick: 0.04 });
        return { w, s };
      });
      k.wear('glaze');
      const top = k.joint(body);
      const lid = k.turned(top, [0, 0, 0], path('.295 0, .27 .14, .19 .27, .09 .34, 0 .36'), shell, {
        smooth: true,
        key: 0.4,
      });
      pattern(k, lid, mark, { name: 'dots', from: 0.25, to: 0.9, rows: 2, n: 8 });
      k.paint(lid, 'zigzag', dark, { n: 11, from: 0, to: 0.13 });
      return (m) => {
        const { q } = m;
        const hide = during(q, 0, 0.55, 0.12, 0.08) + during(q, 2.75, 4.4, 0.12, 0.6);
        const out = boing((q - 0.5) * 0.8, 13, 6) * (1 - ease((q - 2.55) / 0.2));
        body.y = 0.375 + 0.005 * Math.sin(m.t * 1.6) - 0.125 * hide + 0.17 * out;
        body.ry = m.x * 0.5 + 0.8 * Math.sin((q - 0.7) * 4) * during(q, 0.9, 2.4);
        top.y = 0.17 - 0.04 * hide + 0.02 * out;
        top.rz = 0.05 * m.sway + out * (0.14 + 0.1 * Math.sin(q * 9));
        for (const { w, s } of wings) w.rz = -s * (0.2 + out * (1 + 0.6 * Math.sin(q * 26)));
        nest.rz = 0.05 * Math.sin(q * 30) * during(q, 0.05, 0.5, 0.1);
      };
    },
  },

  // Wind it up. Regret it.
  jack: {
    time: 4.2,
    stuff: 'wood',
    bang: 0.85,
    square: true,
    make(k) {
      const { rng } = k,
        { a, b, c, dark, white } = k.inks;
      k.box(k.root, [0, 0.2, 0], [0.28, 0.2, 0.26], a, { key: 0.4 });
      const s = 0.158;
      for (const x of [-1, 1])
        for (const y of [0, 1]) {
          const cell = k.joint(k.root, x * (s / 2 + 0.006), 0.2 + (y - 0.5) * (s + 0.012), 0.262, {
            rz: (rng.ri(0, 3) * Math.PI) / 2,
          });
          k.slab(
            cell,
            [0, 0, 0],
            [
              [-s / 2, -s / 2],
              [s / 2, -s / 2],
              [s / 2, s / 2, s],
              [-s / 2, s / 2],
            ],
            rng.pick([b, b, white]),
            { thick: 0.012, key: 0.42 },
          );
        }
      const crank = k.joint(k.root, 0.29, 0.2, 0.04);
      k.tube(crank, path('-.01 0 0, .045 0 0, .045 .09 0'), 0.012, dark, { n: 3 });
      k.ball(crank, [0.045, 0.1, 0.0], 0.032, c);
      const lid = k.joint(k.root, 0, 0.395, -0.26);
      k.box(lid, [0, 0.026, 0.27], [0.3, 0.03, 0.285], b);
      k.box(lid, [0, -0.012, 0.27], [0.27, 0.02, 0.255], dark, { plain: 1, key: 0.1 });
      const coil = k.joint(k.root, 0, 0.06);
      const turns = Array.from({ length: 61 }, (_, i) => {
        const t = i / 60,
          u = t * 5 * tau;
        return [0.085 * Math.sin(u), t, 0.085 * Math.cos(u)];
      });
      k.tube(coil, turns, 0.013, white, { n: 120 });
      k.wear('clay');
      const head = k.joint(k.root);
      const skull = k.ball(head, [0, 0, 0], [0.15, 0.145, 0.14], c);
      face(k, head, skull, { y: 0.035, R: 0.145, lids: c, count: 2 });
      crest(k, head, 0.14, 0.11, rng.pick(['hat', 'comb', 'crown', 'sprout']));
      return (m) => {
        const { q } = m;
        const wind = during(q, 0, 0.8, 0.1, 0.05);
        const up = boing((q - 0.8) * 0.75, 15, 3.4) * (1 - ease((q - 3.1) / 0.5));
        crank.rx = ease(q / 0.8) * tau * 2;
        k.root.rz = 0.035 * Math.sin(q * 34) * wind;
        head.y = 0.39 - 0.12 * wind + 0.25 * up + 0.006 * Math.sin(m.t * 1.7);
        head.x = 0.09 * Math.sin((q - 0.8) * 5) * up * Math.exp(-0.5 * Math.max(0, q - 0.8));
        head.rz = -head.x * 2.2;
        head.ry = m.x * 0.5;
        coil.sy = Math.max(0.05, head.y - 0.17);
        coil.rz = -head.x * 1.1;
        lid.rx = -0.5 + 0.47 * wind - 1.45 * clamp(up * 1.4, 0, 1.1);
      };
    },
  },

  // All mouth. Somebody lives in there.
  mouth: {
    time: 4,
    stuff: 'clay',
    bang: 2.78,
    make(k) {
      const { rng } = k,
        { a, b, c, dark, white } = k.inks;
      const low = k.turned(k.root, [0, 0, 0], path('0 0, .28 0 .16, .33 .31 .01, 0 .31'), b, { key: 0.12 });
      pattern(k, low, a, {
        name: rng.pick(['bands', 'dots', 'zigzag', 'gores', 'checks']),
        from: 0.3,
        to: 0.58,
        rows: 2,
      });
      k.ball(k.root, [0, 0.31, 0], [0.3, 0.02, 0.3], dark, { plain: 1, key: 0.05 });
      k.ball(k.root, [0, 0.325, 0.1], [0.15, 0.035, 0.18], c, { key: 0.1 });
      const jaw = k.joint(k.root, 0, 0.315, -0.3);
      k.turned(jaw, [0, 0, 0.3], path('0 0, .33 0 .01, .3 .35 .28, 0 .36'), a, { key: 0.05 });
      k.ball(jaw, [0, -0.005, 0.3], [0.305, 0.012, 0.305], dark, { plain: 1, key: 0.08 });
      const tooth = (at, j, y, z, r, h, rz) => {
        const t = (at - 0.5) * 2.3;
        const f = k.joint(j, Math.sin(t) * 0.318, y, z + Math.cos(t) * 0.318, { rz });
        k.turned(f, [0, 0, 0], cone(r, h), white, { key: 0.16, stuff: 'bare' });
      };
      // The lower ones close between the upper ones.
      const n = rng.pick([4, 5, 6]);
      for (let i = 0; i < n; i++) tooth((i + 0.5) / n, jaw, 0.012, 0.3, 0.042, 0.1, Math.PI);
      for (const i of { 4: [1, 3], 5: [1, 4], 6: [1, 3, 5] }[n]) tooth(i / n, k.root, 0.3, 0, 0.04, 0.085, 0);
      const eyes = [-1, 1].map((s) =>
        k.eye(jaw, [s * 0.14, 0.34, 0.45], rng.r(0.095, 0.12), { lids: a, iris: k.inks.iris }),
      );
      // Two more eyes, right at the back.
      const guest = k.joint(k.root, 0, 0.42, -0.02);
      for (const s of [-1, 1]) k.eye(guest, [s * 0.062, 0, 0], 0.048, { lids: dark });
      return (m) => {
        const { q } = m;
        const open = ease((q - 0.1) / 0.7) * (1 - ease((q - 2.7) / 0.1));
        jaw.rx = -1.12 * open - 0.02 * Math.max(0, Math.sin(m.t * 1.3));
        jaw.y = 0.315 - 0.05 * during(q, 2.75, 3.2, 0.06);
        guest.y = 0.37 + 0.1 * ease((q - 0.8) / 0.4) * open;
        guest.ry = 0.7 * Math.sin((q - 1.1) * 3.4);
        guest.sx = guest.sy = guest.sz = Math.max(0.001, ease(open * 2));
        k.root.ry = m.x * 0.35 * (1 - open);
        for (const e of eyes) e.open = 1 - 0.55 * open;
      };
    },
  },

  // In it goes. Out it comes, one eye at a time.
  snail: {
    time: 4,
    stuff: 'clay',
    square: true,
    make(k) {
      const { rng } = k,
        { a, b, c, dark } = k.inks;
      const d = rng.pick([-1, 1]);
      const foot = k.joint(k.root);
      k.ball(foot, [0, 0.05, 0], [0.41, 0.06, 0.14], a);
      const house = k.joint(k.root, -d * 0.09, 0.07);
      const shell = k.ball(house, [0, 0.27, 0], [0.28, 0.28, 0.19], b, {
        stuff: rng.pick(['glaze', 'wood']),
      });
      const spiral = Array.from({ length: 44 }, (_, i) => {
        const t = i / 43,
          u = d * t * 2.4 * tau + 1.2,
          r = 0.235 * (1 - t) + 0.012;
        const x = r * Math.sin(u),
          y = 0.27 + r * Math.cos(u);
        return [x, y, k.front(shell, x, y)];
      });
      k.tube(house, spiral, 0.024, b === dark ? c : rng.pick([c, dark]), { n: 90, key: 0.1, stuff: 'cord' });
      const neck = k.joint(k.root, d * 0.24, 0.06, 0.02);
      k.tube(neck, path('-.1 0 0, .03 .05 0, .08 .2 0, .09 .25 0', d), 0.075, a, { n: 12 });
      const head = k.joint(neck, d * 0.09, 0.27, 0);
      const skull = k.ball(head, [0, 0, 0], [0.105, 0.09, 0.1], a);
      mouth(k, head, skull, d * 0.02, -0.03, 0.035, rng.pick(['smile', 'line', 'oh', 'fang']));
      const stalks = [-1, 1].map((s) => {
        const j = k.joint(head, s * 0.05, 0.06, 0.01);
        k.tube(j, path('0 0 0, 0 .17 0'), 0.019, a);
        const e = k.joint(head);
        k.eye(e, [0, 0, 0], 0.08, { lids: a, iris: k.inks.iris });
        return { j, e, s };
      });
      return (m) => {
        const { q } = m;
        const hide = ease(q / 0.16) * (1 - ease((q - 1.5) / 0.5));
        const size = 1 - 0.97 * hide;
        Object.assign(neck, { x: d * mix(0.2, 0.02, hide), sx: size, sy: size, sz: size });
        foot.sx = 1 - 0.42 * hide;
        house.y = 0.07 - 0.065 * hide;
        house.rz =
          0.03 * Math.sin(m.t) + 0.22 * Math.sin(q * 13) * Math.exp(-3 * Math.max(0, q - 0.1)) * hide;
        head.ry = m.x * 0.4;
        stalks.forEach(({ j, e, s }, i) => {
          const up = 1 - 0.9 * during(q, 0, 2.2 + i * 0.7, 0.1, 0.25);
          j.sy = up;
          j.rz = -s * 0.24 + m.sway * 0.7 + 0.05 * Math.sin(m.t * 1.4 + i);
          e.x = s * 0.05 - Math.sin(j.rz) * 0.2 * up;
          e.y = 0.06 + Math.cos(j.rz) * 0.2 * up;
          e.z = 0.02;
        });
      };
    },
  },

  // Plenty of hands and nothing to do.
  octopus: {
    time: 5,
    stuff: 'knit',
    make(k) {
      const { a, b, c, white } = k.inks;
      const head = k.joint(k.root, 0, 0.17);
      const dome = k.turned(
        head,
        [0, 0, 0],
        path('0 0, .2 0 .06, .2 .12 .1, .285 .28 .16, .24 .55 .24, 0 .56'),
        a,
      );
      pattern(k, dome, b, {
        name: k.rng.pick(['dots', 'dots', 'checks', 'gores']),
        from: 0.66,
        to: 0.98,
        rows: 3,
        n: 9,
      });
      face(k, head, dome, { y: 0.25, R: 0.25 });
      const n = 8;
      const arms = Array.from({ length: n }, (_, i) => {
        const turn = ((i + 0.5) / n) * tau;
        return { turn, set: beads(k, k.root, 7, [0.062, 0.03], [a, a, b]) };
      });
      const balls = [c, b, white].map((ink) => {
        const j = k.joint(k.root);
        k.ball(j, [0, 0, 0], 0.052, ink);
        return j;
      });
      return (m) => {
        const { q, t } = m;
        const play = during(q, 0.15, 4.7, 0.4, 0.4);
        head.y = 0.17 + 0.01 * Math.sin(t * 1.8);
        head.ry = m.x * 0.5;
        head.rz = m.tilt * 0.6 + m.sway * 0.2;
        arms.forEach(({ turn, set }, i) => {
          const sx = Math.sin(turn),
            sz = Math.cos(turn);
          const up = i === 1 || i === 6 ? play : 0,
            side = Math.sign(sx);
          set((u) => {
            const far = 0.12 + 0.3 * u,
              wave = 0.018 * Math.sin(t * 2.2 + i * 1.9 - u * 5) * u;
            const low = [
              sx * far,
              0.17 * (1 - u) ** 2 + 0.04 + 0.1 * Math.max(0, u - 0.62) + wave,
              sz * far * 0.85,
            ];
            const beat = 0.05 * Math.sin(q * 7 + (side > 0 ? 0 : Math.PI));
            const high = [side * (0.16 + 0.25 * Math.sin(u * 2.4)), 0.14 + 0.42 * u + beat * u, 0.16];
            return low.map((x, j) => mix(x, high[j], up));
          });
        });
        balls.forEach((j, i) => {
          const at = q * 0.95 + i / 3,
            u = at % 1,
            way = Math.floor(at) % 2 ? 1 : -1;
          j.x = way * mix(-0.33, 0.33, u);
          j.y = 0.57 + 1.2 * u * (1 - u);
          j.z = 0.18;
          j.sx = j.sy = j.sz = Math.max(0.001, during(q, 0.35 + i * 0.12, 4.5 - i * 0.12, 0.2));
        });
      };
    },
  },

  // Castanets.
  crab: {
    time: 3.4,
    stuff: ['clay', 'glaze'],
    square: true,
    make(k) {
      const { a, b, c } = k.inks;
      const body = k.joint(k.root, 0, 0.27);
      const shell = k.turned(
        body,
        [0, 0, 0],
        path('0 -.13, .19 -.13 .08, .305 .01 .08, .19 .15 .12, 0 .16'),
        a,
        { deep: 0.72 },
      );
      pattern(k, shell, b, {
        from: 0.58,
        to: 0.96,
        rows: 2,
        name: k.rng.pick(['dots', 'gores', 'checks', 'scales']),
      });
      mouth(k, body, shell, 0, -0.03, 0.055, k.rng.pick(moods));
      for (const s of [-1, 1]) {
        const stalk = k.joint(body, s * 0.1, 0.12, 0.05);
        k.tube(stalk, path('0 0 0, 0 .13 0'), 0.02, a);
        k.eye(stalk, [0, 0.17, 0.0], 0.085, { lids: a, iris: k.inks.iris });
        k.live((m) => (stalk.rz = -s * 0.2 + m.sway * 0.8));
        for (let i = 0; i < 3; i++) {
          const leg = k.joint(body, s * (0.2 + i * 0.025), -0.05, 0.1 - i * 0.1);
          k.tube(leg, path('0 0 0, .1 .04 0, .14 -.2 .02', s), 0.02, i % 2 ? b : c, { n: 10 });
          k.live((m) => (leg.rz = s * 0.05 + 0.22 * Math.sin(m.q * 15 + i * 2.1 + s) * during(m.q, 0, 3.2)));
        }
      }
      const claws = [-1, 1].map((s) => {
        const arm = k.joint(body, s * 0.25, 0.02, 0.1);
        k.tube(arm, path('0 0 0, .09 .03 .02, .08 .16 .03', s), 0.026, c, { n: 10 });
        const hand = k.joint(arm, s * 0.08, 0.18, 0.04);
        const jaws = [1, -1].map((up) => {
          const j = k.joint(hand, 0, 0, 0);
          k.slab(
            j,
            [0, 0, 0],
            half(0.085).map(([x, y, r]) => [x + 0.085, up * y, r]),
            a,
            { thick: 0.09 },
          );
          return { j, up };
        });
        return { arm, hand, jaws, s };
      });
      return (m) => {
        const { q } = m;
        const dance = during(q, 0, 3.3, 0.2, 0.3);
        body.x = 0.13 * Math.sin(q * 4.4) * dance;
        body.y = 0.27 + 0.008 * Math.sin(m.t * 2) + 0.03 * Math.abs(Math.sin(q * 8.8)) * dance;
        body.rz = -0.12 * Math.sin(q * 4.4) * dance + m.sway * 0.1;
        body.ry = m.x * 0.3;
        for (const { arm, hand, jaws, s } of claws) {
          arm.rz = s * (0.28 * dance + 0.05 * Math.sin(m.t * 1.5));
          hand.rz = Math.PI / 2 - s * (0.35 - 0.2 * dance);
          const gape =
            0.28 +
            0.06 * Math.sin(m.t * 1.3 + s) +
            dance * (0.32 * Math.abs(Math.sin(q * 8.8 + (s > 0 ? 0 : 0.8))) - 0.2);
          for (const { j, up } of jaws) j.rz = up * gape;
        }
      };
    },
  },

  // Shows off at the slightest excuse.
  cactus: {
    time: 3.6,
    stuff: 'knit',
    make(k) {
      const { rng } = k,
        { a, b, c, white } = k.inks;
      const pot = k.turned(
        k.root,
        [0, 0, 0],
        path('0 0, .17 0 .02, .215 .18 .01, .25 .18 .012, .25 .25 .015, 0 .25'),
        b,
        { stuff: rng.pick(['clay', 'glaze', 'wood']) },
      );
      k.paint(pot, 'zigzag', white, { n: 12, from: 0.34, to: 0.55 });
      const body = k.joint(k.root, 0, 0.22);
      const trunk = k.turned(body, [0, 0, 0], pill(0.175, 0.5), a);
      k.paint(trunk, 'gores', blend(a, k.inks.night, 0.28), { n: 12, from: 0.1, to: 0.96 });
      face(k, body, trunk, { y: 0.3, R: 0.17, count: rng.pick([1, 2, 2]) });
      const arms = [-1, 1].map((s) => {
        const arm = k.joint(body, s * 0.15, s > 0 ? 0.22 : 0.15, 0);
        k.tube(arm, path('0 0 0, .1 .005 0, .15 .05 0, .15 .19 0', s), 0.052, a, { n: 14 });
        return { arm, s };
      });
      const flower = k.joint(body, 0.02, 0.495, 0.04);
      const petals = Array.from({ length: 6 }, (_, i) => {
        const p = k.joint(flower, 0, 0, 0, { rz: (i / 6) * tau });
        k.slab(p, [0, 0, 0], leaf(0.075, 0.12), c, { thick: 0.025, stuff: 'clay' });
        return p;
      });
      k.ball(flower, [0, 0, 0.012], 0.03, white);
      return (m) => {
        const { q } = m;
        const pump = during(q, 0.1, 3.2, 0.2, 0.3),
          beat = Math.max(0, Math.sin(q * 7)) * pump;
        body.sy = 1 - 0.07 * beat;
        body.sx = body.sz = 1 + 0.08 * beat;
        body.rz = m.sway * 0.25 + 0.1 * Math.sin(q * 3.5) * pump;
        body.ry = m.x * 0.35;
        for (const { arm, s } of arms) {
          arm.rz = s * (0.06 * Math.sin(m.t * 1.6 + s) - 0.5 * pump + 0.8 * beat);
          arm.sx = arm.sy = 1 + 0.16 * beat;
        }
        flower.sx = flower.sy = flower.sz = 0.8 + 0.6 * boing((q - 0.2) * 0.9, 12, 5) * pump;
        flower.rz = 0.12 * Math.sin(m.t) + q * 1.6 * pump;
        petals.forEach((p, i) => (p.rx = 0.5 - 0.5 * pump + 0.05 * Math.sin(m.t * 2 + i)));
      };
    },
  },

  // Careful with that.
  cyclops: {
    time: 3.6,
    stuff: ['clay', 'knit'],
    bang: 0.5,
    make(k) {
      const { a, b, c, dark } = k.inks;
      const body = k.joint(k.root, 0, 0.47);
      const hood = k.ball(body, [0, 0, 0], [0.3, 0.29, 0.28], a);
      pattern(k, hood, b, {
        name: k.rng.pick(['bands', 'dots', 'checks', 'zigzag']),
        from: 0.02,
        to: 0.3,
        rows: 2,
        n: 8,
      });
      k.ball(body, [0, 0.03, 0.15], [0.205, 0.205, 0.16], dark, { plain: 1, key: -0.1 });
      const eye = k.eye(body, [0, 0.03, 0.12], 0.215, { iris: c, lids: a, size: 0.5 });
      crest(
        k,
        body,
        0.28,
        0.2,
        k.rng.pick(['horns', 'antennae', 'sprout', 'hat', 'comb', 'ears', 'propeller']),
      );
      const legs = [-1, 1].map((s) => {
        const l = k.joint(k.root, s * 0.12, 0.22);
        k.tube(l, path('0 0 0, 0 -.17 0'), 0.03, a);
        k.turned(l, [0, -0.22, 0.03], path('0 0, .085 0 .01, .075 .075 .07, 0 .08'), b, { deep: 1.3 });
        return { l, s };
      });
      const arms = [-1, 1].map((s) => {
        const arm = k.joint(body, s * 0.28, -0.03, 0.04);
        k.tube(arm, path('0 0 0, .06 -.06 .03, .07 -.15 .06', s), 0.024, a, { n: 8 });
        k.ball(arm, [s * 0.07, -0.17, 0.06], 0.04, b);
        return { arm, s };
      });
      return (m) => {
        const { q } = m;
        // Out it falls, bounces three times and hops back in.
        const out = during(q, 0.25, 3.05, 0.16, 0.22),
          fall = Math.max(0, q - 0.4);
        const hop = Math.abs(Math.cos(fall * 5.2)) * (fall > 2.35 ? 1 : Math.exp(-0.25 * fall));
        eye.globe.z = 0.27 * out;
        eye.globe.y = out * (mix(-0.29, 0.02, hop) - 0.0);
        const flat = out * Math.max(0, 1 - hop * 6);
        eye.globe.sy = 1 - 0.22 * flat;
        eye.globe.sx = 1 + 0.14 * flat;
        eye.globe.rz = -q * 2.4 * during(q, 0.4, 2.7, 0.4);
        eye.open = 1 - 0.35 * during(q, 0.3, 3.1, 0.3);
        body.y = 0.47 + 0.01 * Math.sin(m.t * 1.8) - 0.03 * during(q, 0, 0.3, 0.1) - 0.02 * hop * out;
        body.rx = 0.12 * out;
        body.ry = m.x * 0.35 * (1 - out);
        body.rz = m.sway * 0.2;
        for (const { arm, s } of arms)
          arm.rz = s * (0.1 + 0.08 * Math.sin(m.t * 1.5) + out * (0.75 + 0.6 * hop));
        for (const { l, s } of legs) l.rz = s * 0.05;
      };
    },
  },

  // Never misses.
  toucan: {
    time: 3,
    stuff: 'wood',
    square: true,
    make(k) {
      const { rng } = k,
        { a, b, c, dark, white } = k.inks;
      const d = rng.pick([-1, 1]);
      const body = k.joint(k.root, -d * 0.06, 0.05, 0, { rz: d * 0.12 });
      const trunk = k.turned(body, [0, 0, 0], path('0 0, .17 0 .1, .24 .24 .2, .15 .56 .14, 0 .56'), a);
      k.paint(trunk, 'patch', white, { x: d * 0.1, y: 0.33, rx: 0.13, ry: 0.17 });
      const tail = k.joint(body, -d * 0.13, 0.13, -0.08);
      k.slab(tail, [0, 0, 0], path('-.05 .03 .04, .05 .03 .04, .06 -.17 .05, -.06 -.17 .05'), b, {
        thick: 0.04,
      });
      const wing = k.joint(body, -d * 0.2, 0.42, 0.155, { ry: -d * 0.85 });
      k.turned(wing, [0, -0.34, 0], path('0 0, .1 .15 .12, .08 .34 .08, 0 .34'), b, { deep: 0.45, key: 0.1 });
      for (const s of [-1, 1]) k.ball(k.root, [s * 0.08 - d * 0.02, 0.03, 0.08], [0.055, 0.03, 0.08], c);
      const head = k.joint(k.root, 0, 0.66);
      const skull = k.ball(head, [0, 0, 0], [0.165, 0.16, 0.165], a);
      for (const s of [-1, 1]) {
        k.paint(skull, 'patch', white, { x: s * 0.1, y: 0.05, rx: 0.095, ry: 0.09 });
        k.eye(head, [s * 0.105, 0.055, k.front(skull, s * 0.105, 0.055) - 0.015], 0.066, {
          iris: c,
          lids: b,
        });
      }
      // The beak runs along z, so it is a cone that has been laid down.
      const bill = (side) => {
        const j = k.joint(head, 0, -0.045, 0.1);
        const tip = k.joint(j, 0, 0, 0, { rx: Math.PI / 2 });
        const shape =
          side > 0
            ? path('0 0, .105 0 .02, .1 .24 .12, .02 .43 .02, 0 .43')
            : path('0 0, .07 0 .02, .06 .2 .08, .012 .36 .012, 0 .36');
        const part = k.turned(tip, [0, 0, 0], shape, c, { key: side > 0 ? 0.1 : 0.05 });
        k.paint(part, 'bands', side > 0 ? b : dark, { n: 1, from: 0.42, to: 0.6 });
        k.paint(part, 'bands', dark, { n: 1, from: 0.86, to: 1 });
        return j;
      };
      const upper = bill(1),
        lower = bill(-1);
      lower.y = -0.08;
      const berry = k.joint(k.root);
      k.ball(berry, [0, 0, 0], 0.042, rng.pick([c, white]));
      return (m) => {
        const { q } = m;
        const up = during(q, 0.35, 1.75, 0.2, 0.12);
        const bite =
          during(q, 0.15, 0.55, 0.1, 0.06) +
          during(q, 1.05, 1.68, 0.15, 0.06) +
          0.5 * during(q, 1.9, 2.05, 0.05) +
          0.4 * during(q, 2.2, 2.35, 0.05);
        head.ry = d * (0.85 + 0.25 * up) + m.x * 0.45 * (1 - up);
        head.rx = -m.y * 0.25 * (1 - up) - 0.75 * up;
        head.rz = m.tilt * 0.7;
        head.y = 0.63 - 0.06 * up + 0.01 * Math.sin(m.t * 1.7);
        head.x = d * 0.02;
        for (const e of k.eyes) e.open = 1 - up;
        upper.rx = -0.24 * bite;
        lower.rx = 0.42 * bite;
        const u = clamp((q - 0.5) / 1.12);
        berry.x = d * mix(0.33, 0.24, u);
        berry.y = 0.66 + u * (1 - u);
        berry.z = 0.2;
        berry.sx = berry.sy = berry.sz = Math.max(0.001, during(q, 0.42, 1.64, 0.1, 0.05));
        wing.rz = d * (0.2 + 0.04 * Math.sin(m.t * 1.4)) - d * 0.7 * during(q, 1.7, 2.4, 0.15);
        tail.rz = -d * 0.5 + m.sway * 0.5;
      };
    },
  },

  // A gentleman never forgets who lives upstairs.
  mushroom: {
    time: 3.4,
    stuff: 'clay',
    make(k) {
      const { rng } = k,
        { a, b, c, white, dark } = k.inks;
      const stem = k.joint(k.root);
      const trunk = k.turned(stem, [0, 0, 0], path('0 0, .2 0 .08, .17 .28 .1, .17 .42 .1, 0 .44'), white);
      face(k, stem, trunk, { y: 0.24, R: 0.19, lids: a, count: rng.pick([1, 2, 2]) });
      const lodger = k.joint(stem, 0, 0.4);
      k.ball(lodger, [0, 0.045, 0], [0.085, 0.075, 0.08], c);
      k.eye(lodger, [0, 0.06, 0.05], 0.05, { lids: c });
      const cap = k.joint(stem, 0, 0.4);
      const dome = k.turned(
        cap,
        [0, 0, 0],
        path('0 .03, .3 .015 .05, .41 -.015 .02, .38 .18 .2, .1 .33 .2, 0 .33'),
        a,
        { key: 0.35, stuff: rng.pick(['glaze', 'knit', 'clay']) },
      );
      pattern(k, dome, b, {
        name: rng.pick(['dots', 'dots', 'gores', 'scales', 'quarters']),
        from: 0.52,
        to: 0.98,
        rows: 2,
        n: 8,
        r: 0.055,
      });
      const arms = [-1, 1].map((s) => {
        const arm = k.joint(stem, s * 0.17, 0.2, 0.06);
        k.tube(arm, path('0 0 0, .13 .05 .1, .17 .25 .08', s), 0.02, dark, { n: 10 });
        return arm;
      });
      for (const s of [-1, 1]) k.ball(k.root, [s * 0.09, 0.03, 0.1], [0.07, 0.03, 0.09], a);
      return (m) => {
        const { q } = m;
        const lift = boing((q - 0.25) * 0.8, 10, 6) * (1 - ease((q - 2.7) / 0.25));
        cap.y = 0.4 + 0.008 * Math.sin(m.t * 1.8) + 0.24 * lift - 0.03 * during(q, 0, 0.25, 0.1);
        cap.x = 0.05 * lift;
        cap.rz = m.sway * 0.12 - 0.34 * lift;
        stem.ry = m.x * 0.4;
        stem.rz = m.sway * 0.1;
        stem.rx = 0.16 * lift;
        lodger.y = 0.38 + 0.05 * lift + 0.05 * Math.abs(Math.sin((q - 0.7) * 6)) * during(q, 0.7, 2.4);
        // One hand for the hat. The other one keeps out of it.
        arms[0].rz = 2.5 + 0.06 * Math.sin(m.t * 1.4);
        arms[1].rz = mix(-2.5, 0, lift);
        for (const arm of arms) arm.sx = arm.sy = 0.62;
        arms[1].sy = arms[1].sx = mix(0.62, 1, lift);
      };
    },
  },

  // They do not get on.
  twins: {
    time: 3.4,
    stuff: ['glaze', 'clay'],
    bang: 0.75,
    make(k) {
      const { a, b, c } = k.inks;
      const body = k.joint(k.root);
      const trunk = k.turned(body, [0, 0, 0], path('0 0, .25 0 .1, .29 .17 .12, .16 .36 .1, 0 .37'), a);
      pattern(k, trunk, b, { from: 0.3, to: 0.72, rows: 2 });
      for (const s of [-1, 1]) k.ball(body, [s * 0.12, 0.03, 0.16], [0.075, 0.032, 0.09], c);
      const heads = [-1, 1].map((s) => {
        const skin = s < 0 ? a : b;
        const set = beads(k, body, 5, [0.075, 0.062], [skin, c], { key: -0.25, stuff: 'wood' });
        const j = k.joint(body);
        const skull = k.ball(j, [0, 0, 0], [0.165, 0.155, 0.155], skin);
        face(k, j, skull, { y: 0.02, R: 0.155, lids: skin });
        crest(k, j, 0.15, 0.12);
        return { j, set, s };
      });
      return (m) => {
        const { q } = m;
        const angry = during(q, 0.1, 2.9, 0.25, 0.4);
        // Back, forward, clonk.
        const swing = Math.sin((q - 0.1) * 7.2) * during(q, 0.1, 2.2, 0.2, 0.3);
        for (const { j, set, s } of heads) {
          j.x = s * (0.2 + 0.09 * swing - 0.01 * angry) + m.sway * 0.05;
          j.y = 0.64 + s * 0.035 + 0.012 * Math.sin(m.t * 1.6 + s) - 0.05 * Math.abs(swing);
          j.rz =
            -s * (0.05 + 0.22 * swing) + m.tilt * 0.5 + 0.12 * Math.sin(q * 12) * during(q, 2.2, 3.2, 0.2);
          j.ry = mix(m.x * 0.5, -s * 0.85, angry);
          set((u) => [mix(s * 0.075, j.x, u), mix(0.3, j.y - 0.08, u), 0]);
        }
        body.rz = m.sway * 0.08;
      };
    },
  },

  // The only one with hair, and it is not very attached to it.
  mop: {
    time: 5,
    stuff: 'clay',
    bang: 0.95,
    make(k) {
      const { rng } = k,
        { a, b, c, white, dark } = k.inks;
      const bald = blend('#f2a5b3', white, 0.25);
      const body = k.joint(k.root);
      const skull = k.turned(body, [0, 0.03, 0], path('0 0, .18 0 .1, .21 .24 .2, .17 .56 .17, 0 .56'), bald);
      k.paint(skull, 'dip', white, { to: 0.36 });
      k.paint(skull, 'dots', c, { n: 9, rows: 2, from: 0.16, to: 0.36, r: 0.022 });
      const eyes = [-1, 1].map((s) =>
        k.eye(body, [s * 0.085, 0.42, k.front(skull, s * 0.085, 0.42) - 0.01], 0.075, {
          lids: bald,
          iris: k.inks.iris,
        }),
      );
      k.ball(body, [0, 0.345, 0.2], [0.05, 0.04, 0.045], dark, { gloss: 1, key: 0.12 });
      for (const s of [-1, 1]) k.ball(body, [s * 0.09, 0.03, 0.12], [0.07, 0.032, 0.09], c);
      const arms = [-1, 1].map((s) => {
        const arm = k.joint(body, s * 0.18, 0.28, 0.08);
        k.tube(arm, path('0 0 0, .05 -.07 .05, -.05 -.13 .12', s), 0.026, bald, { n: 8 });
        return { arm, s };
      });
      const cords = [];
      const comb = (n, ring, from, to, high, long) => {
        for (let i = 0; i < n; i++) {
          const t = mix(from, to, (i + 0.5) / n) + rng.r(-0.05, 0.05);
          const l = long * rng.r(0.9, 1.06),
            wide = ring * rng.r(0.96, 1.08);
          const j = k.joint(k.root, Math.sin(t) * 0.05, high, Math.cos(t) * 0.05, { ry: t });
          const line = [
            [0, 0, 0],
            [0, -0.03, wide * 0.5],
            [0, -0.17, wide * 0.9],
            [0, -l, wide * 0.95],
          ];
          k.tube(j, line, rng.r(0.031, 0.038), rng.pick([a, a, b]), {
            n: 12,
            key: Math.cos(t) * 0.1,
            stuff: 'cord',
          });
          cords.push({ j, t, high, delay: rng.r(0, 0.35), spin: rng.r(-0.9, 0.9), lie: rng.r(1.3, 1.52) });
        }
      };
      comb(22, 0.27, 0.45, tau - 0.45, 0.68, 0.62);
      comb(11, 0.235, -1.25, 1.25, 0.7, 0.24);
      return (m) => {
        const { q } = m;
        const bare = during(q, 0.5, 3.9, 0.2, 0.3);
        body.ry = m.x * 0.35 * (1 - bare) + 0.3 * Math.sin(q * 2.6) * bare;
        body.rz = 0.03 * Math.sin(q * 40) * during(q, 0, 0.45, 0.1) + 0.02 * Math.sin(q * 34) * bare;
        for (const e of eyes) e.open = 1;
        for (const { arm, s } of arms) arm.rz = s * (0.1 - 0.5 * bare);
        for (const { j, t, high, delay, spin, lie } of cords) {
          const f = clamp((q - 0.45 - delay) / 0.42);
          const down = f * f * (1 - boing((q - 3.75 - delay * 0.6) * 1.1, 11, 6));
          j.y = mix(high, 0.05, down);
          j.x = Math.sin(t) * mix(0.05, 0.11, down);
          j.z = Math.cos(t) * mix(0.05, 0.11, down);
          j.ry = t + spin * down;
          j.rx = -lie * down;
          j.sy = mix(1, 0.42, down);
          j.sz = mix(1, 0.3, down);
          j.rz = m.sway * 0.35 * (1 - down) + 0.02 * Math.sin(m.t * 1.6 + t * 3);
        }
      };
    },
  },
};

// ---- two cells up ----

const tall = {
  // Everybody has an opinion.
  totem: {
    time: 3.2,
    stuff: 'wood',
    make(k) {
      const { rng, inks } = k;
      const colours = [inks, ...inks.others(3)],
        stuffs = rng.shuffle(['wood', 'glaze', 'clay', 'knit']);
      const floors = [];
      let y = 0;
      const limit = k.h - 0.26;
      for (let i = 0; limit - y > 0.22 && i < 7; i++) {
        const { a, b } = colours[i % colours.length];
        const kind = i % 2 ? rng.pick(['ball', 'drum', 'cone']) : rng.pick(['cube', 'drum', 'bowl', 'cube']);
        const want = { ball: 0.48, cube: 0.42, drum: 0.36, bowl: 0.34, cone: 0.42 }[kind];
        const high = limit - y - want < 0.2 ? limit - y : want;
        const j = k.joint(k.root, 0, y);
        k.wear(stuffs[i % stuffs.length]);
        let part;
        if (kind === 'cube') part = k.box(j, [0, high / 2, 0], [0.29, high / 2, 0.27], a);
        else if (kind === 'ball') part = k.ball(j, [0, high / 2, 0], [0.31, high / 2, 0.3], a);
        else {
          const shapes = {
            drum: drum(0.33, high, 0.05),
            bowl: [
              [0, 0],
              [0.18, 0, 0.03],
              [0.36, high, 0.02],
              [0, high],
            ],
            cone: [
              [0, 0],
              [0.35, 0, 0.03],
              [0.18, high, 0.03],
              [0, high],
            ],
          };
          part = k.turned(j, [0, 0, 0], shapes[kind], a);
          const [from, to] = [0.05, 0.21].map((y) => k.at(part, 0, y * high)[1]);
          pattern(k, part, b, {
            from,
            to,
            rows: 1,
            n: 14,
            name: rng.pick(['zigzag', 'checks', 'gores', 'quarters']),
          });
        }
        const surface =
          kind === 'cube'
            ? {
                ...part,
                profile: path('.29 -1, .29 1'),
                r: undefined,
                deep: 100,
              }
            : part;
        if (kind === 'cube') surface.flat = 0.27;
        const seat = kind === 'cube' ? { front: () => 0.27 } : k;
        face({ ...k, front: seat.front }, j, surface, {
          y: high * 0.63,
          R: Math.min(0.25, high * 0.56),
          lids: a,
          drop: 0.64,
        });
        floors.push({ j, y, i });
        y += high;
      }
      crest(k, floors[floors.length - 1].j, y - floors[floors.length - 1].y, 0.24);
      return (m) => {
        for (const { j, y, i } of floors) {
          j.ry = m.x * (0.3 + 0.08 * i) + (i % 2 ? -1 : 1) * tau * ease((m.q - 0.1 - i * 0.16) / 1.4);
          j.x = m.sway * 0.03 * i;
          j.rz = m.sway * 0.03 * i;
          j.y = y + 0.035 * i * during(m.q, 0, 2.9, 0.3, 0.2);
        }
      };
    },
  },

  // A push puppet. Somebody has pressed the button.
  giraffe: {
    time: 3.4,
    stuff: 'wood',
    make(k) {
      const { rng } = k,
        { a, b, c, dark, white } = k.inks;
      const d = rng.pick([-1, 1]);
      const stand = k.turned(k.root, [0, 0, 0], drum(0.34, 0.15, 0.03), b);
      pattern(k, stand, c, {
        name: rng.pick(['gores', 'zigzag', 'checks', 'dots']),
        from: 0.46,
        to: 0.62,
        rows: 1,
        n: 14,
        r: 0.024,
      });
      const top = k.h - 0.48,
        n = Math.round((top - 0.7) / 0.13) + 1,
        legs = [];
      for (const x of [-1, 1])
        for (const z of [-1, 1]) legs.push({ x, z, set: beads(k, k.root, 5, [0.055, 0.045], [a, a, c]) });
      const body = k.joint(k.root);
      const barrel = k.ball(body, [0, 0, 0], [0.24, 0.16, 0.16], a);
      k.paint(barrel, 'dots', b, { n: 9, rows: 3, from: 0.12, to: 0.88, r: 0.042 });
      const tail = k.joint(body, -d * 0.22, 0.04);
      k.tube(tail, path('0 0 0, -.06 -.05 0, -.07 -.17 0', d), 0.012, a, { n: 8 });
      k.ball(tail, [-d * 0.07, -0.19, 0], [0.028, 0.045, 0.028], b);
      const bones = Array.from({ length: n }, (_, i) => {
        const j = k.joint(k.root);
        k.turned(j, [0, -0.07, 0], drum(mix(0.105, 0.078, i / n), 0.14, 0.035), i % 2 ? b : a);
        return j;
      });
      const head = k.joint(k.root);
      const skull = k.ball(head, [0, 0.05, 0], [0.12, 0.115, 0.12], a);
      const snout = k.joint(head, 0, 0.02, 0.06, { rx: Math.PI / 2 + 0.2 });
      k.turned(snout, [0, 0, 0], path('0 0, .085 0 .02, .08 .2 .07, 0 .2'), white);
      for (const s of [-1, 1]) {
        k.ball(head, [s * 0.03, 0.02, 0.255], 0.012, dark, { plain: 1, key: 0.05 });
        k.eye(head, [s * 0.085, 0.085, k.front(skull, s * 0.085, 0.085) - 0.01], 0.055, {
          lids: a,
          iris: k.inks.iris,
        });
        k.tube(head, path('.05 .14 0, .065 .24 0', s), 0.014, a);
        k.ball(head, [s * 0.067, 0.26, 0], 0.03, b);
        const ear = k.joint(head, s * 0.1, 0.11, -0.02);
        k.slab(ear, [0, 0, 0], leaf(0.075, 0.15), a, { thick: 0.025 });
        k.live((m) => (ear.rz = -s * (1.25 + 0.1 * Math.sin(m.t * 1.3)) + m.sway * 0.8));
      }
      return (m) => {
        const { q } = m;
        // Down like a sack, up like a spring.
        const limp = Math.max(-0.1, ease(q / 0.32) * (1 - boing((q - 1.7) * 0.9, 13, 4)));
        const high = mix(0.62, 0.32, limp);
        body.y = high + 0.006 * Math.sin(m.t * 1.6);
        body.rz = d * -0.16 * limp + m.sway * 0.1;
        for (const { x, z, set } of legs)
          set((u) => {
            const knee = Math.sin(Math.PI * u) * 0.19 * limp;
            return [x * (0.15 + knee), mix(0.19, high - 0.06, u), z * 0.09];
          });
        let px = d * 0.15,
          py = high + 0.08,
          angle = 0;
        const step = mix((top - 0.7) / (n - 1), 0.095, ease(limp * 2.2));
        bones.forEach((j, i) => {
          angle = m.sway * 0.05 * i + 0.012 * i * Math.sin(m.t * 1.2) + (d * limp * 3.4 * i) / n;
          j.x = px;
          j.y = py;
          j.rz = angle;
          px -= Math.sin(angle) * step;
          py = Math.max(0.24, py + Math.cos(angle) * step);
        });
        head.x = px;
        head.y = py;
        head.rz = angle * 0.8;
        head.ry = d * 0.55 + m.x * 0.7;
        head.rx = -m.y * 0.3 + 0.5 * limp;
        tail.rz = 0.25 * Math.sin(m.t * 2) + m.sway;
      };
    },
  },

  // Two legs, and it only trusts one of them.
  flamingo: {
    time: 3.4,
    stuff: 'wood',
    make(k) {
      const { rng } = k,
        { a, b, c, dark, white } = k.inks;
      const d = rng.pick([-1, 1]);
      const hip = Math.min(1.02, k.h * 0.47);
      const body = k.joint(k.root, 0, hip);
      const trunk = k.ball(body, [0, 0, 0], [0.26, 0.185, 0.18], a);
      const wing = k.joint(body, -d * 0.04, 0.04, 0.2);
      k.paint(trunk, 'dip', b, { to: 0.2 });
      for (const [i, ink] of [b, c, b].entries())
        k.slab(
          wing,
          [d * (0.06 - i * 0.075), -0.01 - i * 0.01, i * -0.012],
          [
            [-0.055, 0.05, 0.05],
            [0.055, 0.05, 0.05],
            [0.04 - d * 0.04, -0.15 - i * 0.02, 0.05],
            [-0.04 - d * 0.04, -0.15 - i * 0.02, 0.05],
          ],
          ink,
          { thick: 0.03, key: 0.12 },
        );
      const fan = [-1, 0, 1].map((i) => {
        const j = k.joint(body, -d * 0.22, 0.03, -0.03 - 0.016 * Math.abs(i));
        k.slab(j, [0, 0, 0], leaf(0.1, 0.19), i ? b : c, { thick: 0.03 });
        return { j, i };
      });
      const legs = [-1, 1].map((s) => {
        const thigh = k.joint(k.root, s * 0.06, hip - 0.12, 0.02 * s);
        const long = (hip - 0.12) / 2;
        k.tube(
          thigh,
          [
            [0, 0, 0],
            [0, -long, 0],
          ],
          0.017,
          c,
        );
        k.ball(thigh, [0, -long, 0], 0.03, dark);
        const shin = k.joint(thigh, 0, -long);
        k.tube(
          shin,
          [
            [0, 0, 0],
            [0, -long + 0.02, 0],
          ],
          0.015,
          c,
        );
        k.slab(
          shin,
          [d * 0.04, -long + 0.016, 0.03],
          path('-.07 -.014 .012, .07 -.014 .012, .05 .016 .02, -.05 .016 .02'),
          c,
          { thick: 0.12 },
        );
        return { thigh, shin, s };
      });
      const top = k.h - 0.34;
      const set = beads(k, k.root, Math.round((top - hip) * 15), [0.075, 0.05], [a, a, b]);
      const head = k.joint(k.root);
      const skull = k.ball(head, [0, 0, 0], [0.115, 0.105, 0.115], a);
      for (const s of [-1, 1])
        k.eye(head, [s * 0.075, 0.025, k.front(skull, s * 0.075, 0.025) - 0.012], 0.056, {
          lids: a,
          iris: k.inks.iris,
        });
      const bill = k.joint(head, 0, -0.02, 0.09, { rx: Math.PI / 2 + 0.55 });
      const beak = k.turned(
        bill,
        [0, 0, 0],
        path('0 0, .05 0 .01, .045 .12 .03, .008 .25 .008, 0 .25'),
        white,
      );
      k.paint(beak, 'bands', dark, { n: 1, from: 0.62, to: 1 });
      crest(k, head, 0.1, 0.09, rng.pick(['comb', 'antennae', 'crown', 'hat']));
      return (m) => {
        const { q } = m;
        // Four full changes of foot, so that it ends on the leg it started with.
        const beat = q * 2.6,
          jig = q > 0 && beat < 8 ? 1 : 0;
        const lift = Math.cos(beat * Math.PI);
        legs.forEach(({ thigh, shin, s }) => {
          // One leg folds while the other one takes the weight.
          const up = clamp((jig ? lift : 1) * s * d);
          thigh.rz = d * (up - 0.02);
          shin.rz = -d * 2.3 * up;
        });
        const bob = 0.035 * (Math.abs(lift) - 1) * jig;
        body.y = hip + bob + 0.006 * Math.sin(m.t * 1.4);
        body.rz = m.sway * 0.12 + 0.07 * Math.sin(beat * Math.PI) * jig;
        head.x = d * (0.1 + 0.05 * Math.sin(beat * Math.PI) * jig) + m.sway * 0.12;
        head.y = top + bob + 0.012 * Math.sin(m.t * 1.4 + 1) - 0.05 * during(q, 0, 0.3, 0.1);
        head.ry = d * 0.6 + m.x * 0.6;
        head.rx = -m.y * 0.25;
        head.rz = m.tilt;
        const from = [d * 0.2, body.y + 0.06];
        const lean = m.sway * 0.12;
        set((u) => {
          const bend = Math.sin(u * tau * 0.92 + 0.35) * 0.115 * (1 - u * 0.35);
          return [
            mix(from[0], head.x - d * 0.02, u) + d * bend + lean * u * (1 - u),
            mix(from[1], head.y - 0.07, u),
            0,
          ];
        });
        for (const { j, i } of fan)
          j.rz =
            d *
            (1.35 + i * 0.36 + 0.05 * Math.sin(m.t * 1.9) + 0.5 * jig * Math.sin(beat * Math.PI * 2) * 0.3);
        wing.rz = -d * 0.2 * jig * (1 - Math.cos(beat * 2 * tau));
      };
    },
  },
};

// ---- two cells across ----

const long = {
  // The back half has its own ideas.
  dachshund: {
    time: 3.8,
    stuff: 'wood',
    make(k) {
      const { a, b, c, dark } = k.inks;
      const d = k.rng.pick([-1, 1]);
      const n = 11,
        reach = k.w / 2 - 0.52;
      const rear = k.joint(k.root),
        chest = k.joint(k.root);
      const rings = Array.from({ length: n }, (_, i) => {
        const j = k.joint(k.root);
        k.ball(j, [0, 0, 0], [0.115, 0.165, 0.165], i % 2 ? b : a, { stuff: 'knit' });
        return j;
      });
      k.ball(rear, [0, 0.33, 0], [0.17, 0.185, 0.18], a);
      k.ball(chest, [0, 0.35, 0], [0.18, 0.2, 0.19], a);
      const legs = [];
      for (const [j, back] of [
        [rear, 1],
        [chest, 0],
      ])
        for (const z of [-0.1, 0.1]) {
          const l = k.joint(j, z * 0.4, 0.25, z);
          k.turned(l, [0, -0.24, 0], path('0 0, .062 0 .02, .062 .22 .05, 0 .22'), a);
          k.ball(l, [d * 0.02, -0.215, 0.01], [0.085, 0.036, 0.075], c);
          legs.push({ l, back, z });
        }
      const tail = k.joint(rear, -d * 0.13, 0.42);
      k.turned(tail, [0, 0, 0], cone(0.036, 0.27, 0.009), a);
      const neck = k.joint(chest, d * 0.07, 0.42, 0, { rz: -d * 0.35 });
      k.turned(neck, [0, 0, 0], path('0 0, .12 0 .02, .1 .2 .02, 0 .2'), a);
      k.turned(neck, [0, 0.04, 0], drum(0.128, 0.05, 0.015), c, { key: 0.02 });
      const head = k.joint(chest, d * 0.15, 0.66, 0.02);
      const skull = k.ball(head, [0, 0, 0], [0.155, 0.15, 0.16], a);
      const snout = k.joint(head, 0, -0.035, 0.07, { rx: Math.PI / 2 - 0.12 });
      k.turned(snout, [0, 0, 0], path('0 0, .095 0 .02, .07 .25 .07, 0 .25'), a);
      k.ball(head, [0, 0.005, 0.33], [0.052, 0.042, 0.04], dark, { gloss: 1 });
      for (const s of [-1, 1]) {
        k.eye(head, [s * 0.07, 0.075, k.front(skull, s * 0.07, 0.075) - 0.015], 0.064, { iris: k.inks.iris });
        const ear = k.joint(head, s * 0.13, 0.09, -0.05, { ry: s * 0.9 });
        k.slab(ear, [0, 0, 0], path('-.06 .03 .05, .06 .03 .05, .08 -.25 .08, -.08 -.25 .08'), b, {
          thick: 0.05,
        });
        k.live((m) => (ear.rz = s * 0.14 + m.sway * 0.9));
      }
      return (m) => {
        const { q } = m;
        const walk = during(q, 0.15, 3, 1, 0.9),
          hurry = during(q, 0.1, 1.2, 0.1) + during(q, 2.05, 3.05, 0.1);
        const near = walk * reach * 1.2;
        rear.x = -d * (reach - near);
        chest.x = d * reach;
        const step = Math.sin(q * 26) * hurry;
        rear.y = Math.abs(step) * 0.03;
        const arch = 0.36 * Math.sqrt(near) * (1 + 0.04 * Math.sin(q * 20) * hurry);
        rings.forEach((j, i) => {
          const t = (i + 0.5) / n;
          j.x = mix(rear.x, chest.x, t);
          j.y = 0.335 + arch * Math.sin(Math.PI * t) + 0.005 * Math.sin(m.t * 2 + i);
          j.rz =
            0.9 * Math.atan2(arch * Math.PI * Math.cos(Math.PI * t), chest.x - rear.x) +
            (d < 0 ? Math.PI : 0);
        });
        for (const { l, back, z } of legs) l.rz = back ? step * 0.7 * Math.sign(z) : 0;
        const wag = clamp(m.joy + hurry);
        tail.rz = d * (0.75 + 0.35 * Math.sin(m.t * (5 + 9 * wag)) * (0.4 + wag));
        // It takes a while to look back and see who is pushing.
        head.ry = d * (0.75 - 1.5 * during(q, 0.75, 2.3, 0.3)) + m.x * 0.6;
        head.rx = -m.y * 0.3;
        head.rz = m.tilt;
        head.y = 0.66 + 0.01 * Math.sin(m.t * 1.7);
      };
    },
  },

  // Everyone nearby will flinch.
  crocodile: {
    time: 3.2,
    stuff: 'wood',
    bang: 1.12,
    make(k) {
      const { rng } = k,
        { a, b, c, dark, white } = k.inks;
      const d = rng.pick([-1, 1]);
      const back = -(k.w / 2 - 0.08),
        neck = k.w / 2 - 0.68;
      const l = neck - back;
      const body = k.joint(k.root, d * back, 0.2, 0, { rz: (-d * Math.PI) / 2 });
      const trunk = k.turned(
        body,
        [0, 0, 0],
        [
          [0, 0],
          [0.012, 0, 0.01],
          [0.09, l * 0.4, 0.3],
          [0.17, l * 0.68, 0.3],
          [0.15, l, 0.1],
          [0, l + 0.02],
        ],
        a,
      );
      k.paint(trunk, 'belt', white, {
        u0: d > 0 ? 0.13 : -0.4,
        u1: d > 0 ? 0.4 : -0.13,
        from: 0.3,
        to: 0.97,
      });
      for (let i = 0; i < 7; i++) {
        const t = i / 6,
          s = mix(0.04, 0.075, Math.sin(Math.PI * Math.min(1, t * 1.1)));
        const y = mix(0.03, 0.145, clamp(t * 1.5));
        k.slab(
          k.root,
          [d * mix(back + 0.14, neck - 0.06, t), 0.19 + y, 0],
          [
            [-s, 0],
            [s, 0],
            [0, s * 1.5, 0.01],
          ],
          b,
          { thick: 0.05, key: -0.02 },
        );
      }
      for (const [x, z] of path('.42 .14, .42 -.1, .86 .14, .86 -.1')) {
        const leg = k.joint(k.root, d * (back + l * x), 0.15, z);
        k.turned(leg, [0, -0.13, 0], path('0 0, .055 0 .02, .065 .16 .05, 0 .18'), a, {
          key: z > 0 ? 0.08 : -0.1,
        });
        k.ball(leg, [d * 0.03, -0.12, 0.02], [0.085, 0.03, 0.07], b, { key: z > 0 ? 0.1 : -0.1 });
      }
      const head = k.joint(k.root, d * neck, 0.2, 0.02);
      const jawed = (points) => points.map(([x, y, r]) => [d * x, y, r]);
      const saw = (n, from, to, h) => {
        const out = [];
        for (let i = 0; i < n; i++) {
          const s = (to - from) / n;
          out.push([
            [from + i * s, 0],
            [from + (i + 1) * s, 0],
            [from + (i + 0.5) * s, h, 0.005],
          ]);
        }
        return out;
      };
      const lower = k.joint(head);
      k.slab(lower, [0, 0, 0], jawed(path('-.08 -.13 .08, .56 -.07 .04, .58 0 .02, -.08 0 .02')), a, {
        thick: 0.22,
      });
      for (const tooth of saw(6, 0.12, 0.55, 0.05))
        k.slab(lower, [0, 0, 0.09], jawed(tooth), white, { thick: 0.025, key: 0.02, plain: 1 });
      const upper = k.joint(head, 0, 0.005);
      k.slab(
        upper,
        [0, 0, 0],
        jawed(path('-.08 0 .02, .6 0 .02, .62 .1 .05, .44 .07 .08, .16 .15 .1, -.08 .17 .08')),
        a,
        { thick: 0.25 },
      );
      for (const tooth of saw(7, 0.1, 0.59, -0.055))
        k.slab(upper, [0, 0, 0.105], jawed(tooth), white, { thick: 0.025, key: 0.03, plain: 1 });
      for (const z of [-0.07, 0.07]) {
        k.ball(upper, [d * 0.06, 0.17, z], [0.085, 0.075, 0.06], a);
        k.eye(upper, [d * 0.075, 0.185, z + 0.035], 0.062, { lids: b, iris: c });
      }
      k.ball(upper, [d * 0.56, 0.1, 0.05], [0.045, 0.03, 0.04], b);
      // A friend with a dangerous job.
      k.wear('clay');
      const bird = k.joint(k.root);
      k.ball(bird, [0, 0.05, 0], [0.06, 0.05, 0.05], c);
      k.ball(bird, [d * 0.035, 0.1, 0.01], 0.038, c);
      k.eye(bird, [d * 0.04, 0.108, 0.032], 0.017, { lids: c });
      const peck = k.joint(bird, d * 0.065, 0.1, 0.01, { rz: (-d * Math.PI) / 2 });
      k.turned(peck, [0, 0, 0], cone(0.014, 0.045, 0.003), dark);
      return (m) => {
        const { q } = m;
        const gape = during(q, 0.1, 1.15, 0.6, 0.06) + 0.75 * during(q, 1.45, 2.05, 0.3, 0.06);
        const open = 0.07 + 0.02 * Math.sin(m.t * 1.2) + 0.72 * gape;
        upper.rz = d * open;
        lower.rz = -d * 0.1 * gape;
        head.rz = m.tilt * 0.2;
        head.ry = m.x * 0.12;
        // It rides the nose, gets thrown off it and lands back.
        const tip = 0.42,
          angle = open;
        const fly = clamp((q - 1.12) / 0.75);
        bird.x = d * (neck + tip * Math.cos(angle) - 0.075 * Math.sin(angle));
        bird.y =
          0.205 + tip * Math.sin(angle) + 0.075 * Math.cos(angle) + (q > 1.12 ? 1.5 * fly * (1 - fly) : 0);
        bird.z = 0.03;
        bird.rz =
          d * open * 0.5 +
          (q > 1.12 && fly < 1 ? -d * tau * ease(fly) : 0) +
          0.12 * Math.max(0, Math.sin(m.t * 2.7)) * -d;
      };
    },
  },

  // The wave starts at the front and there is always somebody late.
  caterpillar: {
    time: 3.4,
    stuff: 'knit',
    make(k) {
      const { rng, inks } = k,
        { a, c } = inks;
      const d = rng.pick([-1, 1]);
      const coats = [inks, ...inks.others(3)].map(({ a }) => a);
      const n = 8,
        span = k.w - 0.62;
      const rings = Array.from({ length: n }, (_, i) => {
        const j = k.joint(k.root);
        const r = mix(0.105, 0.175, Math.sin((Math.PI * (i + 1.4)) / (n + 1.8)));
        const ink = coats[i % coats.length];
        const part = k.ball(j, [0, 0, 0], [r * 0.92, r, r], ink);
        if (i % 2)
          pattern(k, part, coats[(i + 1) % coats.length], {
            name: rng.pick(['dots', 'bands', 'gores']),
            from: 0.1,
            to: 0.9,
            rows: 3,
            n: 5,
            r: 0.026,
          });
        const feet = [-1, 1].map((z) => {
          const f = k.joint(k.root);
          k.ball(f, [0, 0.03, 0], [0.05, 0.032, 0.05], c, { key: z * 0.1 });
          return { f, z };
        });
        return { j, r, feet };
      });
      const head = k.joint(k.root);
      const skull = k.ball(head, [0, 0, 0], [0.22, 0.21, 0.205], a);
      face(k, head, skull, { y: 0.03, R: 0.215 });
      crest(k, head, 0.2, 0.19, rng.pick(['antennae', 'horns', 'hat', 'crown', 'sprout', 'ears']));
      return (m) => {
        const { q } = m;
        const wave = (t) => {
          let y = 0;
          for (const at of [0.1, 1.35]) {
            const u = clamp((q - at - t * 1.1) / 0.55);
            y += 0.36 * 4 * u * (1 - u);
          }
          return y;
        };
        rings.forEach(({ j, r, feet }, i) => {
          const t = 1 - (i + 0.5) / n;
          const x = d * (-span / 2 + (i / (n - 1)) * (span - 0.2) - 0.1);
          const late = i === 0 ? 0.35 : 0;
          const up = wave(t + late) * 0.8;
          j.x = x;
          j.y = r + 0.045 + up + 0.012 * Math.sin(m.t * 2.4 - i * 0.8);
          j.rz = 0.05 * Math.sin(m.t * 2.4 - i * 0.8);
          for (const { f, z } of feet) {
            f.x = x + 0.02 * z;
            f.y = up;
            f.z = z * r * 0.6;
          }
        });
        head.x = d * (span / 2 - 0.03) + m.sway * 0.04;
        head.y = 0.33 + wave(0) * 0.55 + 0.012 * Math.sin(m.t * 2.4);
        head.z = 0.05;
        head.ry = d * 0.25 + m.x * 0.55;
        head.rx = -m.y * 0.25;
        head.rz = m.tilt;
      };
    },
  },

  // Hold on to your hat.
  whale: {
    time: 3.8,
    stuff: ['glaze', 'glaze', 'clay'],
    bang: 0.78,
    make(k) {
      const { rng } = k,
        { a, b, c, dark, white } = k.inks;
      const d = rng.pick([-1, 1]);
      const l = k.w - 0.42,
        tip = -k.w / 2 + 0.25;
      const body = k.joint(k.root);
      const lie = k.joint(body, d * tip, 0.33, 0, { rz: (-d * Math.PI) / 2 });
      const trunk = k.turned(
        lie,
        [0, 0, 0],
        [
          [0, 0],
          [0.04, 0, 0.02],
          [0.08, l * 0.24, 0.3],
          [0.3, l * 0.62, 0.5],
          [0.33, l * 0.98, 0.33],
          [0, l],
        ],
        a,
      );
      const [u0, u1] = d > 0 ? [0.09, 0.45] : [-0.45, -0.09];
      k.paint(trunk, 'belt', white, { u0, u1, from: 0.26, to: 0.93 });
      for (let i = 0; i < 4; i++) {
        const u = mix(u0, u1, (i + 0.8) / 5.2);
        k.paint(trunk, 'belt', b, { u0: u, u1: u + 0.02 * Math.sign(u1 - u0), from: 0.4, to: 0.88 });
      }
      // The body lies on its side, so its own up is our along.
      const skin = (x, y, out) => [d * (tip + x), y, k.front(trunk, 0.33 - y, x) + out];
      k.eye(body, skin(l * 0.74, 0.38, -0.02), 0.075, { lids: a, iris: k.inks.iris });
      const grin = [0, 1, 2, 3, 4, 5, 6].map((i) =>
        skin(l * (0.77 + i * 0.028), 0.255 + 0.006 * (i - 2.4) ** 2, 0.002),
      );
      k.tube(body, grin, 0.01, dark, { key: 0.1 });
      const fin = k.joint(body, d * (tip + l * 0.56), 0.2, 0.27);
      k.slab(fin, [0, 0, 0], leaf(0.14, 0.265), b, { thick: 0.045, key: 0.05 });
      const fluke = k.joint(body, d * tip, 0.33);
      for (const s of [-1, 1]) {
        const f = k.joint(fluke, 0, 0, 0, { rz: d * 0.2 + s * 0.85 });
        k.slab(f, [0, -0.02, 0], leaf(0.17, 0.27), b, { thick: 0.05 });
      }
      const hole = d * (tip + l * 0.72);
      k.ball(body, [hole, 0.63, 0], [0.05, 0.022, 0.05], dark, { plain: 1 });
      const drops = Array.from({ length: 24 }, (_, i) => {
        const j = k.joint(body);
        k.ball(j, [0, 0, 0], rng.r(0.026, 0.046), rng.pick([white, c, white]));
        return { j, i, side: rng.r(-1, 1), z: rng.r(-0.5, 1) };
      });
      return (m) => {
        const { q } = m;
        const breath = during(q, 0, 0.75, 0.6, 0.1),
          blow = during(q, 0.75, 3, 0.1, 0.4);
        body.sy = 1 + 0.07 * breath - 0.05 * blow + 0.01 * Math.sin(m.t * 1.5);
        body.rz = 0.012 * Math.sin(m.t * 1.2) + d * 0.05 * breath;
        fluke.rz = 0.16 * Math.sin(m.t * 1.9) + d * 0.5 * during(q, 0.7, 1.3, 0.1);
        fin.rz = Math.PI - d * (0.85 + 0.12 * Math.sin(m.t * 1.6) + (0.35 + 0.3 * Math.sin(q * 12)) * blow);
        for (const { j, i, side, z } of drops) {
          const age = q - 0.78 - i * 0.037,
            u = (age * 1.05) % 1;
          j.x = hole + side * 0.3 * u;
          j.y = 0.62 + 1.25 * u * (1 - u) * (1 - 0.25 * Math.abs(side)) - 0.12 * u * u;
          j.z = z * 0.25 * u;
          j.sx =
            j.sy =
            j.sz =
              age < 0 || q > 3.4 ? 0.001 : Math.max(0.001, clamp(u * 9) * (1 - u ** 5) * blow);
        }
      };
    },
  },
};

export const creatures = { small, tall, long };
