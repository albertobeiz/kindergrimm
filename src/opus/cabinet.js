import { makeRng } from '../rng.js';
import { creatures } from './creatures.js';
import { kit, place, poly, settle, touch } from './kit.js';

// A cabinet is a wall of niches with somebody in each of them. It is one object that
// both hands draw: layout, inks, characters, sun and eye.

// A paper, a dark, a shade and six flats. Every cast gets one set and nothing else.
const palettes = [
  ['#f4ecdf', '#221d2e', '#2a1d5e', '#e5472f', '#f4b02f', '#7db9a0', '#f2a5b3', '#1f6f86', '#2f4a9c'],
  ['#1c1830', '#1c1830', '#140d3a', '#f2553d', '#ffc94d', '#2a9d8f', '#f59ac0', '#5a57d1', '#e9dfca'],
  ['#f4e6d0', '#2a1a1f', '#3f1547', '#d9452b', '#f2a52e', '#87983c', '#f3b8a2', '#2c6473', '#a23a5b'],
  ['#fbeee6', '#241f3d', '#3a2470', '#ff7059', '#ffcb5c', '#2f9c95', '#f7b4cc', '#8d7be0', '#2b4c8c'],
  ['#e9edea', '#15262b', '#10334a', '#ee5a36', '#f6c445', '#137a63', '#f3aeb0', '#9ccbd6', '#24508f'],
];
const white = '#fbf5e9';

// How far apart two inks look, in OKLab.
const seen = new Map();
function lab(ink) {
  if (seen.has(ink)) return seen.get(ink);
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(ink.slice(i, i + 2), 16) / 255) ** 2.2);
  const l = Math.cbrt(0.412 * r + 0.536 * g + 0.052 * b),
    m = Math.cbrt(0.212 * r + 0.681 * g + 0.107 * b),
    s = Math.cbrt(0.088 * r + 0.282 * g + 0.63 * b);
  const out = [
    0.21 * l + 0.794 * m - 0.004 * s,
    1.978 * l - 2.429 * m + 0.451 * s,
    0.026 * l + 0.783 * m - 0.809 * s,
  ];
  seen.set(ink, out);
  return out;
}
const apart = (a, b) => Math.hypot(...lab(a).map((x, i) => x - lab(b)[i]));

// What a character is painted with. It has to stand out from its wall, and its
// second ink from its first.
function paints(rng, { flats, dark, night }, wall) {
  const pool = rng.shuffle([...flats, dark]).filter((ink) => ink !== wall);
  const first = (from, against, far) => from.find((ink) => apart(ink, against) > far) ?? from[0];
  const leaf = first([flats[2], flats[4]], wall, 0.1);
  const suit = (a, wall) => {
    const rest = pool.filter((ink) => ink !== a);
    const b = first(
      rest.filter((ink) => ink !== wall),
      a,
      0.2,
    );
    const c = first(
      rest.filter((ink) => ink !== b && ink !== dark),
      a,
      0.16,
    );
    return { a, b, c, white, dark, night, leaf, iris: rng.pick([c, null, null]) };
  };
  const a = first(pool, wall, 0.22);
  const rest = pool.filter((ink) => ink !== a);
  return {
    ...suit(a, wall),
    others: (n) => Array.from({ length: n }, (_, i) => suit(rest[i % rest.length], a)),
  };
}

export function grow(kind, plan, seed, wall, palette, room) {
  const { make, stuff, ...plans } = creatures[kind][plan];
  const rng = makeRng(seed),
    live = [];
  const k = Object.assign(kit(rng, paints(rng, palette, wall), rng.pick([].concat(stuff))), room, {
    live: (f) => live.push(f),
  });
  const pose = make(k);
  // t is its own clock and q is how far it is into its trick, or -1.
  const life = { t: rng.r(0, 20), q: -1, x: 0, y: 0, sway: 0, joy: 0, tilt: 0, blink: 0 };
  return {
    ...k,
    ...plans,
    plan,
    life,
    // The view is the angle it is seen from. It leans a little towards it and its
    // eyes do the rest, so that nobody ends up looking at your knees.
    settle(view = [0, 0]) {
      pose(life);
      for (const f of live) f(life);
      k.stand.ry = view[0] * 0.4;
      k.stand.rx = -view[1] * 0.4;
      for (const e of k.eyes) {
        e.socket.ry = view[0] * 0.6;
        e.socket.rx = -view[1] * 0.6;
        e.gaze.ry = e.x;
        e.gaze.rx = -e.y;
        e.spark.ry = e.x * 0.55;
        e.spark.rx = -e.y * 0.55;
        e.top.rx = 1.5 - e.open * (1 - life.blink) * 2.35;
        e.low.rx = 1.1;
      }
      for (const j of k.joints) settle(j);
      this.view = view;
    },
  };
}

// ---- the wall ----

const spans = { small: [1, 1], tall: [1, 2], long: [2, 1], big: [2, 2] };
const gap = 0.06;

// Scatter the large tiles, keep apart the ones that are alike and fill up the rest.
function mosaic(rng, cols, rows) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null)),
    tiles = [];
  const n = cols * rows,
    some = Math.floor(n / 9);
  const cells = (kind, x, y, grow = 0) => {
    const [w, h] = spans[kind],
      out = [];
    for (let j = y - grow; j < y + h + grow; j++)
      for (let i = x - grow; i < x + w + grow; i++) out.push([i, j]);
    return out;
  };
  const place = (kind, spots, loose) => {
    const spot = spots.find(
      ([x, y]) =>
        cells(kind, x, y).every(([i, j]) => grid[j]?.[i] === null) &&
        (loose || cells(kind, x, y, 1).every(([i, j]) => grid[j]?.[i]?.kind !== kind)),
    );
    if (!spot) return;
    const tile = { kind, col: spot[0], row: spot[1] };
    for (const [i, j] of cells(kind, ...spot)) grid[j][i] = tile;
    return tiles.push(tile);
  };
  const all = grid.flatMap((row, j) => row.map((_, i) => [i, j]));
  // There are as many small characters as there are, so a large wall gets more big ones.
  const few = Object.keys(creatures.small).length;
  const big = Math.max(1, Math.ceil((n - 4 * some - few) / 3));
  for (const [kind, many] of [
    ['big', big],
    ['long', some],
    ['tall', some],
    ['small', n],
  ])
    for (let i = 0; i < many; i++) {
      const spots = rng.shuffle(all);
      if (!place(kind, spots, kind === 'small')) place(kind, spots, true);
    }
  for (const tile of tiles) {
    const near = cells(tile.kind, tile.col, tile.row, 1).map(([i, j]) => grid[j]?.[i]);
    tile.near = [...new Set(near)].filter((t) => t && t !== tile);
  }
  return tiles;
}

// The front of the cabinet cuts whoever is too big for what can be seen of their niche.
// They shrink until they fit, whichever way they look.
function fit({ x, y, w, h, arch, scale, creature }, eye) {
  const { stand, life, parts } = creature;
  const skin = parts.map((part) => [part.j.m, touch(part)]);
  const inside = (px, py) => {
    const across = Math.abs(px - x) + 0.02 * scale,
      up = py - (y + h - arch) + 0.03 * scale;
    return across < w / 2 && Math.hypot(arch && across, Math.max(0, up)) <= arch;
  };
  const seen = ([px, py, pz]) => {
    const near = eye.far / (eye.far - pz);
    return inside(px, py) && inside(eye.x + (px - eye.x) * near, eye.y + (py - eye.y) * near);
  };
  const fits = () =>
    [-0.8, 0.8, 0].every((side) => {
      life.x = side;
      creature.settle();
      // Whatever is waiting for the trick has no size yet.
      return skin.every(
        ([m, points]) => Math.hypot(m[0], m[1], m[2]) < 0.01 || points.every((p) => seen(place(m, p))),
      );
    });
  while (!fits()) for (const axis of ['sx', 'sy', 'sz']) stand[axis] *= 0.97;
}

export function build(w, h, seed) {
  const rng = makeRng(seed);
  const cells = Math.min(32, Math.max(15, (w * h) / 190 ** 2));
  const cols = Math.max(2, Math.round(Math.sqrt((cells * w) / h))),
    rows = Math.max(2, Math.round(cells / cols));
  const unit = Math.min(w / cols, h / rows);
  const wide = (w / unit - gap) / cols,
    high = (h / unit - gap) / rows;
  const [frame, dark, night, ...flats] = palettes[seed % palettes.length];
  const palette = { frame, dark, night, flats };
  const eye = { x: w / unit / 2, y: 1.2, far: 16 };
  const tiles = mosaic(rng, cols, rows);

  // Nobody is cast twice, and the one with the hair always gets a part.
  const cast = Object.fromEntries(
    Object.keys(creatures).map((kind) => [kind, rng.shuffle(Object.keys(creatures[kind]))]),
  );
  const small = tiles.filter(({ kind }) => kind === 'small' || kind === 'big').length;
  cast.small = rng.shuffle(['mop', ...cast.small.filter((plan) => plan !== 'mop').slice(0, small - 1)]);

  const used = new Map(flats.map((ink) => [ink, 0]));
  for (const tile of tiles) {
    const { kind, col, row, near } = tile;
    const [sx, sy] = spans[kind],
      type = kind === 'big' ? 'small' : kind,
      deep = kind === 'big' ? 1.2 : 0.66;
    const left = gap + col * wide,
      width = sx * wide - gap,
      height = sy * high - gap,
      bottom = -(row + sy) * high,
      middle = left + width / 2;
    const plan = cast[type].pop() ?? rng.pick(Object.keys(creatures[type]));

    // Two tiles side by side never share a colour, corner to corner they try not to,
    // and no colour takes over the wall.
    const beside = near.filter(
      (t) =>
        (t.row < row + sy && row < t.row + spans[t.kind][1]) ||
        (t.col < col + sx && col < t.col + spans[t.kind][0]),
    );
    const free = (others) => rng.shuffle(flats).filter((ink) => others.every((t) => t.wall !== ink));
    const wall = [free(near), free(beside), flats]
      .find((walls) => walls.length)
      .reduce((a, b) => (used.get(b) < used.get(a) ? b : a));
    used.set(wall, used.get(wall) + 1);

    const arch = kind !== 'long' && !creatures[type][plan].square && rng.chance(0.42) ? width / 2 : 0;
    const right = left + width,
      top = bottom + height;
    const scale = Math.min(width / (type === 'long' ? 2 : 1), height / (type === 'tall' ? 2 : 1));
    // The front hides the top and one side of what is half way into the niche.
    const back = deep / 2,
      behind = (v, eye, far) => eye + ((v - eye) * (far + back)) / far;
    const from = Math.max(left, behind(left, eye.x, eye.far)),
      to = Math.min(right, behind(right, eye.x, eye.far));
    const room = { w: (to - from) / scale, h: (behind(top, eye.y, eye.far) - bottom) / scale };
    const creature = grow(type, plan, rng.ri(1, 1e9), wall, palette, room);
    const x = (from + to) / 2;
    Object.assign(creature.stand, { x, y: bottom, z: -back, sx: scale, sy: scale, sz: scale });
    Object.assign(tile, {
      x: middle,
      y: bottom,
      w: width,
      h: height,
      left,
      right,
      deep,
      arch,
      wall,
      creature,
      scale,
      outline: poly([
        [left, bottom],
        [right, bottom],
        [right, top, arch],
        [left, top, arch],
      ]),
      door: 1,
      hinge: rng.pick([-1, 1]),
      motif: motif(rng, palette, sx, sy),
    });
    fit(tile, eye);
  }
  return {
    w,
    h,
    unit,
    cols,
    rows,
    tiles,
    eye,
    sun: [-0.42, 0.34],
    inks: { frame, dark, night },
    start: { ...eye },
  };
}

// ---- the doors ----

const disc = (x, y, r, from = 0, to = 1) =>
  Array.from({ length: 41 }, (_, i) => {
    const a = (from + ((to - from) * i) / 40) * Math.PI * 2;
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });
const block = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

// Each door is one or two plain shapes for every cell that it covers.
const shapes = {
  disc: (a) => [[a, disc(0.5, 0.5, 0.34)]],
  ring: (a, b) => [
    [a, disc(0.5, 0.5, 0.5)],
    [b, disc(0.5, 0.5, 0.25)],
  ],
  half: (a, b) => [
    [a, disc(0.5, 0, 0.5, 0, 0.5)],
    [b, disc(0.5, 0.5, 0.5, 0, 0.5)],
  ],
  quarter: (a, b) => [
    [a, [[0, 0], ...disc(0, 0, 1, 0, 0.25)]],
    [b, [[0, 0], ...disc(0, 0, 0.5, 0, 0.25)]],
  ],
  leaf: (a) => [[a, [...disc(0, 1, 1, 0.75, 1), ...disc(1, 0, 1, 0.25, 0.5)]]],
  stripes: (a) => [0, 1, 2].map((i) => [a, block(0, (2 * i + 0.5) / 6, 1, 1 / 6)]),
  checks: (a, b) => [
    [a, block(0, 0, 0.5, 0.5)],
    [a, block(0.5, 0.5, 0.5, 0.5)],
    [b, disc(0.25, 0.75, 0.13)],
    [b, disc(0.75, 0.25, 0.13)],
  ],
  peak: (a, b) => [
    [
      a,
      [
        [0, 0],
        [1, 0],
        [0.5, 1],
      ],
    ],
    [
      b,
      [
        [0.25, 0],
        [0.75, 0],
        [0.5, 0.5],
      ],
    ],
  ],
};

function motif(rng, { flats, dark }, sx, sy) {
  const [ground, a, b] = rng.shuffle([...flats, dark]);
  const shape = shapes[rng.pick(Object.keys(shapes))];
  const out = [];
  for (let j = 0; j < sy; j++)
    for (let i = 0; i < sx; i++) {
      const turn = rng.ri(0, 3);
      for (const [ink, points] of shape(a, b))
        out.push([
          ink,
          points.map(([x, y]) => {
            for (let k = 0; k < turn; k++) [x, y] = [1 - y, x];
            // A hair too large, so that no ground shows between two cells.
            return [x, y].map((v) => 0.5 + (v - 0.5) * 1.012).map((v, n) => (v + [i, j][n]) / [sx, sy][n]);
          }),
        ]);
    }
  return { ground, shapes: out };
}
