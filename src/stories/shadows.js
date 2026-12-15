import {
  TAU,
  beat,
  clamp,
  mix,
  ease,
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
  dispose,
} from './paper.js';

const night = '#141322',
  gold = '#f5cb78';
function room(w, h, k, floor) {
  const c = sheet(w, h, k),
    r = random(321);
  c.fillStyle = gradient(c, 0, h, '#684744', '#bd8758', '#e7b974', '#a1694c');
  c.fillRect(0, 0, w, h);
  const tile = sheet(118, 134, 1.5);
  for (const [x, y] of [
    [59, 67],
    [0, 0],
    [0, 134],
    [118, 0],
    [118, 134],
  ]) {
    tile.save();
    tile.translate(x, y);
    for (const d of [-1, 1]) {
      tile.save();
      tile.scale(d, 1);
      shape(tile, 'M0 -66 C7 -24 51 -36 59 0 Q54 19 29 28 Q3 36 0 66', null, 1.8, '#532c3477');
      shape(
        tile,
        'M1 29 Q-2 14 8 3 Q25 -6 15 -14 Q34 -13 26 1 C24 6 16 6 20 1 Q8 8 9 14 Q18 6 32 10 Q22 17 20 16 Q9 18 1 29 M0 -32 Q14 -18 0 -7Z',
        '#55283555',
      );
      dot(tile, 8, -22, 2, 2.7, '#56262b55');
      tile.restore();
    }
    tile.restore();
  }
  c.save();
  c.scale(1 / 1.5, 1 / 1.5);
  c.fillStyle = c.createPattern(tile.canvas, 'repeat');
  c.fillRect(0, 0, w * 1.5, h * 1.5);
  c.restore();
  for (let i = 0; i < 80; i++) {
    const x = r() * w,
      y = r() * floor;
    scratch(c, r, x, y, x + r() * 3, y + r() * 170, r() * 11, '#43243916');
  }
  for (let j = 0; j < 20; j++) {
    let x = w * r(),
      y = floor * r();
    for (let i = 0; i < 12; i++) {
      const u = x + r() * 13 - 6,
        v = y + r() * 12;
      scratch(c, r, x, y, u, v, r() * 1.8, '#321a2059');
      x = u;
      y = v;
    }
  }
  c.fillStyle = gradient(c, floor - 51, floor, '#492835', '#855044', '#452834');
  c.fillRect(0, floor - 51, w, 51);
  for (const [y, size, col] of [
    [-51, 6, '#492132'],
    [-47, 3, '#ecb377'],
    [-39, 4, '#532f32'],
    [-8, 2, '#ac7655'],
    [0, 6, '#462834'],
  ])
    line(c, [0, floor + y, w, floor + y], size, col);
  c.fillStyle = gradient(c, floor, h, '#84513d', '#dda063', '#5c3940');
  c.fillRect(0, floor, w, h - floor);
  for (let j = -18; j <= 18; j++) {
    const x = w * 0.5 + (j + 0.35) * 90;
    const dest = w * 0.5 + (x - w * 0.5) * 2.3;
    line(c, [x, floor, dest, h], 3, '#381e2b9c');
    for (let i = 0; i < 45; i++) {
      const f = r(),
        t = r(),
        m = Math.min(1, t + r() * 0.45);
      const a = x + f * 90,
        b = dest + f * 207;
      scratch(
        c,
        r,
        mix(a, b, t),
        mix(floor, h, t),
        mix(a, b, m),
        mix(floor, h, m),
        0.4 + r() * 2,
        r() > 0.36 ? '#421d2f66' : '#f6c88058',
      );
    }
  }
  for (const y of [0.34, 0.78]) line(c, [0, mix(floor, h, y), w, mix(floor, h, y)], 2, '#42222f99');
  for (let i = 0; i < 2600; i++) {
    const x = r() * w,
      y = r() * h;
    scratch(c, r, x, y, x + r() * 34, y - r() * 6, 0.1 + r() * 1.7, r() > 0.43 ? '#33162136' : '#ffe6b03b');
  }
  grain(c, w, h, 0.44);
  return c.canvas;
}

// Distinct cutouts share one pivot at the feet. Broken edges and hatching
// are painted once, while the eyes, mouths and projection move independently.
const outlines = [
  'M-17 0 Q-16 -84 -54 -139 L-84 -159 -68 -160 Q-112 -208 -63 -237 Q-114 -292 -85 -355 Q-62 -341 -46 -295 L-49 -330 Q-28 -313 -27 -253 L-11 -260 -15 -249 14 -260 11 -249 Q20 -332 70 -340 Q84 -295 50 -238 Q107 -212 69 -163 L81 -164 Q67 -144 47 -138 Q24 -67 17 0Z',
  'M-23 0 Q-11 -75 -79 -131 L-66 -132 -102 -163 -85 -160 -113 -196 -96 -188 Q-115 -223 -94 -253 Q-122 -272 -105 -341 Q-86 -289 -60 -288 L-76 -310 -48 -299 -55 -327 -25 -309 0 -362 21 -310 56 -333 44 -298 80 -309 64 -282 Q101 -294 109 -340 Q127 -286 94 -255 Q104 -244 107 -221 L116 -229 102 -203 117 -211 96 -172 115 -176 75 -138 87 -141 Q22 -95 21 0Z',
  'M-17 0 Q-2 -102 -35 -141 Q-57 -158 -53 -194 Q-94 -215 -95 -247 Q-68 -247 -49 -226 Q-45 -272 1 -283 Q39 -278 48 -229 Q60 -245 98 -247 Q89 -219 54 -194 Q49 -152 23 -132 Q4 -77 17 0Z',
];
function beast(id) {
  const c = sheet(310, 396, 2),
    r = random(101 + id);
  c.translate(155, 388);
  const ink = '#1d1724';
  const p = shape(c, outlines[id], ink, 3.8, ink);
  for (let j = 0; j < 6; j++) {
    c.save();
    c.translate(r() * 6 - 3, r() * 6 - 3);
    stroke(c, p, r() * 2, '#180f22aa');
    c.restore();
  }
  const pen = (x, y, u, v, width) => {
    line(c, [x, y, u, v], width, ink);
    for (let n = 0; n < 6; n++)
      scratch(
        c,
        r,
        x + r() * 6 - 3,
        y + r() * 5 - 3,
        u + r() * 5 - 2,
        v + r() * 6 - 3,
        1 + r() * 3,
        '#1c1125af',
      );
  };
  for (const d of [-1, 1]) {
    c.save();
    c.scale(d, 1);
    if (id === 2) {
      pen(28, -246, 68, -291, 13);
      pen(68, -291, 77, -349, 7);
      pen(62, -282, 108, -302, 6);
      pen(108, -302, 128, -344, 4);
      pen(43, -260, 35, -318, 6);
      pen(35, -318, 12, -355, 4);
      pen(36, -297, 54, -332, 3);
      pen(72, -318, 102, -348, 4);
      pen(106, -301, 140, -314, 3);
      pen(116, -317, 111, -336, 3);
    }
    if (id !== 1) {
      const px = id === 0 ? 94 : 104,
        py = id === 0 ? -152 : -81;
      pen(12, -88, 68, -117, 9);
      pen(68, -117, px, py, 6);
      for (let j = -1; j < 3; j++) {
        const endX = px + 14 + j * 8,
          endY = py + (id === 0 ? -1 : 1) * (18 - j * 5);
        pen(px, py, endX, endY, 3);
        pen(endX, endY, endX + j * 3 - 3, endY + (id === 0 ? -12 : 15), 1.6);
      }
    }
    if (id === 0) for (let j = 0; j < 4; j++) pen(48, -193 + j * 8, 121 - j * 6, -210 + j * 19, 1);
    if (id === 1)
      for (let j = 0; j < 66; j++) {
        const a = r() * 2.9 - 1.42,
          x = 98 * Math.cos(a),
          y = -215 + 85 * Math.sin(a);
        scratch(c, r, x * 0.82, y, x + 12 * r(), y + 24 * r() - 4, 3.6, ink);
      }
    c.restore();
  }
  c.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 2100; i++) {
    const x = r() * 266 - 125,
      y = -r() * 370;
    scratch(
      c,
      r,
      x,
      y,
      x - 5 - r() * 43,
      y + r() * 16,
      0.2 + r() * 2.2,
      r() > 0.48 ? '#c298742c' : '#09071c9b',
    );
  }
  c.globalCompositeOperation = 'source-over';
  Pencil.rub(c, -155, -388, 310, 396, 0.7);
  return c.canvas;
}

function grin(c, id, t, open) {
  c.save();
  c.translate(id === 0 ? 8 : 0, id === 0 ? -169 : -183);
  c.rotate(id === 0 ? -0.13 : 0.07);
  c.scale(id === 0 ? 0.55 : 1, open);
  const p = shape(c, 'M-69 -20 Q-4 14 68 -19 Q-3 72 -69 -20Z', '#120f1b', 2, '#120f1b');
  c.clip(p);
  for (let i = -6; i <= 6; i++) {
    const x = i * 10,
      y = -3 - x * x * 0.0036;
    line(c, [x - 4, y - 6, x + 2, y + 9 + 7 * Math.sin(i * 7 + t * beat * 3) ** 2, x + 6, y - 6], 2, gold);
    shape(c, 'M' + (x - 4) + ' ' + (y - 5) + 'l6 ' + (12 + 6 * Math.cos(i) ** 2) + ' 4 -14Z', gold);
    const v = 27 - x * x * 0.0098;
    shape(c, 'M' + (x - 4) + ' ' + v + 'l4 -11 6 13Z', '#dfa865');
  }
  c.restore();
}
const sockets = [
  [
    [-34, -204, 14, 19],
    [27, -209, 22, 25],
  ],
  [
    [-46, -235, 24, 16],
    [46, -235, 24, 16],
  ],
  [
    [0, -239, 13, 16],
    [-24, -208, 12, 15],
    [24, -208, 12, 15],
    [0, -177, 11, 8],
  ],
];
function face(c, id, b, t, lamp, dark) {
  const u = t * beat + b.phase;
  const blink = pulse(((t + b.phase) % 4) - 2, 0.14);
  const turn = clamp((lamp.x - b.x) / (b.k * 200), -1, 1);
  if (id !== 2) grin(c, id, t, 0.72 + 0.22 * Math.sin(6 * u) + 0.31 * dark);
  for (const [x, y, rx, ry] of sockets[id]) {
    c.save();
    c.translate(x, y);
    c.rotate(id === 1 ? -Math.sign(x) * 0.36 : 0.16 * Math.sin(u * 3));
    c.scale(rx, Math.max(0.7, ry * (1 - blink)));
    dot(c, 0, 0, 1.18, 1.18, '#f9b25028');
    dot(c, 0, 0, 1, 1, dark > 0.6 ? '#fee5a5' : gold);
    dot(c, 0.41 * turn, 0.22, id === 0 ? 0.29 : 0.16, 0.69, night);
    dot(c, 0.41 * turn - 0.05, 0.01, 0.067, 0.067, '#fffada');
    c.restore();
  }
}

function lantern(c, x, y, size, u, dark) {
  const brass = '#995130',
    rim = '#321f29';
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  dot(c, 0, 1, 55, 5, '#210f1b91');
  const wire = 'M-21 -69 C-40 -150 42 -146 22 -69';
  shape(c, wire, null, 3, rim);
  shape(
    c,
    'M-23 -71 Q-18 -47 -26 -36 Q-34 -11 0 -12 Q35 -9 25 -37 L21 -71Z',
    gradient(c, -68, -13, '#5e3a32', '#df833b', '#612838'),
    3,
    rim,
  );
  c.save();
  c.globalAlpha = 1 - dark;
  wash(c, 0, -43, 86, '#fff6bb', '#ffc1448f', '#ff6b0000');
  dot(c, 0, -41, 21, 24, '#ffb839be');
  c.rotate(0.05 * Math.sin(u * 47));
  shape(c, 'M0 -63 Q-1 -47 -10 -40 Q-13 -21 0 -23 Q14 -23 10 -41 L6 -36Z', '#fff2ab');
  dot(c, 0, -33, 6, 9, '#fffcdd');
  c.restore();
  for (const d of [-1, 1]) {
    c.save();
    c.scale(d, 1);
    const rail = 'M14 -12 Q32 -15 32 -29 L32 -66 Q31 -79 12 -79';
    shape(c, rail, null, 8, rim);
    shape(c, rail, null, 3.8, brass);
    line(c, [21, -62, -21, -21], 1.7, '#452033a1');
    line(c, [19, -59, 18, -48], 2, '#ffecb4ba');
    c.restore();
  }
  shape(
    c,
    'M-29 -65 L-27 -72 -17 -80 -15 -92 15 -92 17 -81 27 -74 29 -65Z M-35 -1 L-32 -11 -17 -17 -12 -24 13 -24 17 -17 32 -11 35 -1Z',
    brass,
    3,
    rim,
  );
  line(c, [-23, -73, 22, -73], 2, gold);
  line(c, [-27, -10, 5, -11], 2, gold);
  for (let i = -2; i <= 2; i++) line(c, [i * 5, -88, i * 5, -83], 2.7, rim);
  line(c, [-17, -93, 17, -93], 5, rim);
  const r = random(136);
  for (let j = 0; j < 90; j++) {
    const x = r() * 44 - 22,
      y = r() > 0.5 ? -70 : -7;
    scratch(c, r, x, y + r() * 4, x + 5, y - r() * 6, 0.3 + r(), r() > 0.5 ? '#ffcd686b' : '#1c102592');
  }
  c.restore();
}
export function create(w, h, k, seed) {
  const narrow = w / h < 1.04;
  const ids = narrow ? [1, 2] : [0, 1, 2];
  const floor = h * 0.713;
  const wall = room(w, h, k, floor);
  const props = ids.map(beast);
  const gap = Math.min(w / (narrow ? 2.16 : 3.37), h * 0.59);
  const actors = ids.map((id, i) => {
    const b = cast(['ball', 'fluff', 'biped'][id], seed, id, {}, 450);
    b.x = w * 0.5 + (i - (ids.length - 1) / 2) * gap;
    b.y = h * (id === 1 ? 0.811 : 0.79);
    b.k = Math.min((gap * 0.49) / 106, (h * (id === 2 ? 0.292 : 0.236)) / b.actor.h);
    return b;
  });
  const lamp = { x: 0.38 * w, y: h * 0.917, dark: 0, height: 0.5 };
  const r = random(seed);
  const dust = Array.from({ length: 108 }, () => [r() * w, r() * h, r() * 1.8 + 0.7, r() * TAU]);
  function step(t, dt, input) {
    const u = t * beat;
    const autoX = 0.5 - 0.31 * Math.cos(u * 2 + 0.69) - 0.072 * Math.sin(u * 5);
    const aim = input.manual ? input.x : autoX;
    const altitude = input.manual ? input.y : 0.48 + 0.38 * Math.cos(3 * u);
    const off = input.manual
      ? Number(input.down)
      : smooth(((t % 16) - 9.2) * 2.8) * (1 - smooth(((t % 16) - 11.18) * 6));
    const a = dt ? ease(10, dt) : 1;
    lamp.x = mix(lamp.x, clamp(aim * w, 0.074 * w, 0.926 * w), a);
    lamp.y = mix(lamp.y, h * (0.871 + 0.096 * altitude), a);
    lamp.height = mix(lamp.height, altitude, a);
    lamp.dark = mix(lamp.dark, off, dt ? ease(9, dt) : 1);
    actors.forEach((b, i) => {
      const fright = smooth((lamp.dark - i * 0.08) * 1.6);
      const turn = Math.sin(4 * u + b.phase) > 0.57 || lamp.dark > 0.32;
      const dx = clamp((b.x - lamp.x) / gap, -1, 1);
      const target = turn ? b.x + dx * gap * 0.44 : lamp.x;
      act(
        b,
        t,
        dt,
        target,
        turn ? 0.16 * h : lamp.y,
        fright * 0.79,
        dx * (turn ? 8 : 3),
        pulse(lamp.dark - 0.36, 0.19),
      );
    });
  }
  function project(c, b, t) {
    const gapX = (b.x - lamp.x) / gap;
    const lit = Math.exp(-0.6 * gapX * gapX);
    const width = (gap * (0.75 + 0.19 * lit)) / 253;
    const heightK = (b.y - h * (0.066 + 0.122 * (1 - lit) + 0.058 * (1 - lamp.height))) / 365;
    c.translate(b.x, b.y);
    c.transform(
      width,
      0,
      (-0.16 * gap * clamp(gapX, -1, 1) + gap * 0.047 * Math.sin(3 * t * beat + b.phase)) / 365,
      heightK * (1 + 0.024 * Math.sin(4 * t * beat + b.phase)),
      0,
      0,
    );
    return lit;
  }
  function paint(c, t) {
    const u = t * beat;
    const { x, y, dark } = lamp;
    const light = 1 - dark;
    const radius = Math.min(w * 1.03, h * 1.15) * (1 + 0.012 * Math.sin(u * 51) + 0.009 * Math.cos(u * 36));
    c.drawImage(wall, 0, 0, w, h);
    c.save();
    c.globalCompositeOperation = 'screen';
    wash(c, x, h * 0.53, radius * 0.81, '#ffc056ce', '#ffbd523b', '#fa731100');
    c.restore();
    // Shadows open from the soles, bending away from the pool of light.
    actors.forEach((b, i) => {
      c.save();
      const lit = project(c, b, t);
      c.globalAlpha = 0.78 + 0.19 * lit;
      c.drawImage(props[i], -155, -388, 310, 396);
      c.restore();
    });
    const vignette = c.createRadialGradient(x, h * 0.54, 10, x, h * 0.54, radius);
    vignette.addColorStop(0, '#1a102000');
    vignette.addColorStop(0.31, '#1e142429');
    vignette.addColorStop(0.66, '#151326b0');
    vignette.addColorStop(1, '#111122f9');
    c.fillStyle = vignette;
    c.fillRect(0, 0, w, h);
    for (const [a, b, size, phase] of dust)
      dot(
        c,
        a + 24 * Math.sin(u * 3 + phase),
        b + 35 * Math.cos(u * 2 + phase),
        size,
        size * 0.7,
        '#ffd17468',
        phase,
      );
    c.fillStyle = 'rgba(15,14,28,' + dark * 0.99 + ')';
    c.fillRect(0, 0, w, h);
    actors.forEach((b, i) => {
      c.save();
      const lit = project(c, b, t);
      c.globalAlpha = 0.68 + 0.32 * lit;
      face(c, ids[i], b, t, lamp, dark);
      c.restore();
    });
    c.save();
    c.translate(x, y);
    c.scale(1, 0.24);
    c.globalAlpha = light;
    wash(c, 0, 0, radius * 0.56, '#ffcb71e3', '#e7974e80', '#b5540e00');
    c.restore();
    for (const b of actors) {
      c.save();
      c.translate(b.x, b.y);
      c.scale(b.k, b.k);
      dot(c, 0, 0, 68, 6, '#160d1c9a');
      Characters.shadow(c, b.actor, (x - b.x) / w, 1, 1);
      Characters.paint(c, b.actor, {
        x: b.lookX,
        y: b.lookY,
        fear: b.fear,
        lean: b.lean,
        t,
        phase: b.phase,
        blink: b.blink,
        near: b.near,
        night: dark,
        opacity: 1 - dark * 0.985,
        stretch: 0.023 * Math.sin(u * 5 + b.phase) - 0.108 * b.fear,
      });
      c.restore();
    }
    const size = Math.min(h * 0.00148, w * 0.00194);
    c.save();
    c.globalAlpha = light;
    wash(c, x, y - 46 * size, size * 188, '#ffcb6782', '#ffa43e3b', '#ff7b1300');
    c.restore();
    c.globalAlpha = 1 - 0.72 * dark;
    lantern(c, x, y, size, u, dark);
  }
  return { w, h, actors, lamp, step, paint, dispose: () => dispose(actors, wall, ...props) };
}
