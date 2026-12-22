import { makeRng } from '../rng.js';
import { clamp, ease, tau } from './kit.js';

// What everything is made of. A swatch is a square of relief that repeats: light
// stands out and dark sinks in. solid.js carves it and flat.js prints it, so that
// wood is wood in both dimensions.
export const side = 512;
// How many cells it covers.
export const span = 1.15;

// Smooth noise that repeats, from -1 to 1. The grid can be longer one way.
function noise(rng, cols, rows = cols) {
  const at = Float32Array.from({ length: cols * rows }, () => rng.r(-1, 1));
  return (x, y) => {
    const i = Math.floor(x * cols),
      j = Math.floor(y * rows);
    const u = x * cols - i,
      v = y * rows - j;
    const s = u * u * (3 - 2 * u),
      t = v * v * (3 - 2 * v);
    const a = i % cols,
      b = (i + 1) % cols,
      c = (j % rows) * cols,
      d = ((j + 1) % rows) * cols;
    return (at[c + a] * (1 - s) + at[c + b] * s) * (1 - t) + (at[d + a] * (1 - s) + at[d + b] * s) * t;
  };
}

// Calls f(dx, dy, i) for every point around a spot, in pixels, over the edges too.
function around(x, y, reach, f) {
  for (let j = Math.floor(y - reach); j <= y + reach; j++)
    for (let i = Math.floor(x - reach); i <= x + reach; i++)
      f(i - x, j - y, ((j + side) % side) * side + ((i + side) % side));
}

const fill = (f) => {
  const out = new Float32Array(side * side);
  for (let j = 0, k = 0; j < side; j++) for (let i = 0; i < side; i++) out[k++] = f(i / side, j / side);
  return out;
};

const swatches = {
  // Growth rings, seen along the plank. They darken slowly and end at once.
  wood(rng) {
    const bend = noise(rng, 2, 2),
      wave = noise(rng, 5, 3),
      fibre = noise(rng, 190, 6),
      pore = noise(rng, 256, 26);
    return fill((x, y) => {
      const ring = 27 * x + 4.6 * bend(x, y) + 0.9 * wave(x, y) + 40;
      const late = ring % 1;
      // Good years and bad years.
      const year = 0.6 + 0.4 * Math.sin(Math.floor(ring % 27) * 2.4);
      const line = late < 0.84 ? (late / 0.84) ** 4 : (1 - late) / 0.16;
      return 0.68 - 0.42 * year * line + 0.14 * fibre(x, y) - 0.55 * Math.max(0, pore(x, y) - 0.6);
    });
  },
  // Somebody has been handling this, and has left the prints.
  clay(rng) {
    const dent = noise(rng, 4),
      lump = noise(rng, 9),
      rough = noise(rng, 110),
      warp = noise(rng, 14),
      worn = noise(rng, 26);
    // The second time it is turned, or the grid shows.
    const grit = (x, y) => rough(x, y) + rough((x + y) % 1, (x - y + 1) % 1);
    const out = fill((x, y) => 0.55 + 0.1 * dent(x, y) + 0.05 * lump(x, y) + 0.03 * grit(x, y));
    const prints = [];
    for (let tries = 0; tries < 400 && prints.length < 10; tries++) {
      const x = rng.r(0, side),
        y = rng.r(0, side),
        big = rng.r(32, 44);
      const apart = (a, b) => Math.min(Math.abs(a - b), side - Math.abs(a - b));
      if (prints.some((p) => Math.hypot(apart(x, p.x), apart(y, p.y)) < 1.3 * (big + p.big))) continue;
      prints.push({ x, y, big });
      const turn = rng.r(0, tau),
        // A whorl, or a loop that leaves through the side.
        loop = rng.pick([0, 0.5, 1]);
      around(x, y, big * 1.4, (dx, dy, i) => {
        const u = dx * Math.cos(turn) + dy * Math.sin(turn),
          v = dy * Math.cos(turn) - dx * Math.sin(turn);
        const inside = 1 - (u / big) ** 2 - (v / big / 1.36) ** 2;
        if (inside <= 0) return;
        const [a, b] = [(i % side) / side, Math.floor(i / side) / side];
        const line = Math.hypot(u, v < 0 ? v * (1 - 0.75 * loop) : v * 0.8) + 4 * warp(a, b);
        const press = ease(inside * 2) * clamp(0.75 + 1.1 * worn(a, b));
        out[i] += press * (0.2 * Math.cos((line * tau) / 8.4) - 0.07);
      });
    }
    return out;
  },
  // Iron spots in a glaze.
  glaze(rng) {
    const pool = noise(rng, 4),
      drift = noise(rng, 11);
    const out = fill((x, y) => 0.6 + 0.09 * pool(x, y) + 0.05 * drift(x, y));
    for (let n = 0; n < 1500; n++) {
      const r = 0.7 + 4.6 * rng.r(0, 1) ** 7;
      const deep = rng.chance(0.16) ? -0.3 : rng.r(0.25, 0.6);
      around(rng.r(0, side), rng.r(0, side), r + 1, (dx, dy, i) => {
        out[i] -= deep * clamp(r + 0.5 - Math.hypot(dx, dy));
      });
    }
    return out;
  },
  // Two leaning loops for every stitch, and a yarn that is twisted itself.
  knit(rng) {
    const fuzz = noise(rng, 128),
      pull = noise(rng, 9);
    return fill((x, y) => {
      const a = (x * 16) % 1,
        half = a < 0.5 ? 0 : 1,
        lean = half ? 1 : -1;
      const u = (a - 0.25 - half * 0.5) * 4,
        v = y * 16 + lean * u * 0.24 + 4;
      const w = ((v % 1) - 0.5) * 2;
      const loop = 1 - u * u * 0.9 - Math.abs(w) ** 3 * 0.75;
      return (
        0.16 +
        0.62 * Math.sqrt(Math.max(0, loop)) +
        0.07 * Math.sin((v * 4 - lean * u * 0.5) * tau) +
        0.06 * fuzz(x, y) +
        0.05 * pull(x, y)
      );
    });
  },
  // Three strands around each other.
  cord(rng) {
    const fuzz = noise(rng, 100, 100);
    return fill((x, y) => {
      const s = (3 * x + 8 * y) % 1;
      const strand = Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2));
      return 0.14 + 0.62 * strand + 0.08 * Math.sin((3 * x * 5 - 8 * y * 2) * tau) + 0.08 * fuzz(x, y);
    });
  },
  // A wall that somebody has painted by hand, in every direction.
  plaster(rng) {
    const way = noise(rng, 3),
      patch = noise(rng, 7),
      sway = noise(rng, 6),
      across = noise(rng, 7, 90),
      down = noise(rng, 90, 7),
      sand = noise(rng, 220);
    return fill((x, y) => {
      const t = ease(way(x, y) * 1.1 + patch(x, y) * 0.8 + 0.5),
        bow = 0.03 * sway(x, y) + 1;
      const brush = across((x + bow) % 1, (y + bow) % 1) * t + down((x + bow) % 1, (y + bow) % 1) * (1 - t);
      return 0.55 + 0.2 * brush + 0.08 * patch(x, y) + 0.07 * sand(x, y);
    });
  },
};
export const names = Object.keys(swatches);

// Made the first time that somebody asks for it.
const made = {};
export function swatch(name) {
  if (!made[name]) {
    const relief = swatches[name](makeRng(name.length * 31 + 7));
    made[name] = { relief, mean: relief.reduce((a, b) => a + b) / relief.length };
  }
  return made[name];
}

// All of them in one block for the graphics card: how steep it is both ways and how high.
// They are square roots, because most slopes are gentle and a byte is very little.
let block;
export function plates() {
  if (block) return block;
  block = new Uint8Array(4 * side * side * names.length);
  const byte = (x) => 127.5 + 127.5 * Math.sign(x) * Math.sqrt(Math.min(1, 2 * Math.abs(x)));
  let o = 0;
  for (const name of names) {
    const { relief: h, mean } = swatch(name);
    for (let y = 0; y < side; y++) {
      const row = y * side,
        up = ((y + 1) % side) * side,
        down = ((y + side - 1) % side) * side;
      for (let x = 0; x < side; x++, o += 4) {
        block[o] = byte(h[row + ((x + 1) % side)] - h[row + ((x + side - 1) % side)]);
        block[o + 1] = byte(h[up + x] - h[down + x]);
        block[o + 2] = byte(h[row + x] - mean);
        block[o + 3] = 255;
      }
    }
  }
  return block;
}
export const reading = `
  uniform sampler2DArray swatches;
  vec3 touch(vec2 at, float layer, float sharp) {
    vec3 s = texture(swatches, vec3(at, layer), -sharp).xyz * 2. - 1.;
    return s * abs(s) * .5;
  }`;
