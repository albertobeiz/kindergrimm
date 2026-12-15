import {
  TAU,
  beat,
  mix,
  clamp,
  smooth,
  pulse,
  ease,
  sheet,
  dot,
  line,
  scratch,
  random,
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

const sky = '#556374',
  ink = '#242034';
function town(w, h, k, seed) {
  const c = sheet(w, h, k),
    r = random(547 + seed);
  c.fillStyle = gradient(c, 0, h * 0.72, '#32374e', '#687a88', '#b4bfc0', '#e4dac1');
  c.fillRect(0, 0, w, h);
  wash(c, w * 0.43, h * 0.52, h * 0.72, '#fcedcf94', '#cbd2c221', '#96859400');
  for (let i = 0; i < 1250; i++) {
    const x = r() * w,
      y = r() * h * 0.44;
    scratch(
      c,
      r,
      x,
      y,
      x + 18 + r() * 114,
      y - 5 - r() * 32,
      0.23 + r() * 5,
      r() > 0.36 ? '#2124441c' : '#f9e1d31a',
    );
  }
  for (const z of [0, 1, 2]) {
    const tone = ['#879198', '#5d6e7c', '#364256'][z];
    const base = h * (0.61 + z * 0.051);
    let x = -85;
    while (x < w) {
      const width = (59 + r() * 84) * (1 + z * 0.17);
      const roof = base - (0.055 + 0.093 * r() + 0.052 * Math.abs(x / w - 0.5)) * h;
      const peak = roof - width * (0.19 + 0.44 * r());
      c.fillStyle = tone;
      c.fillRect(x + width * 0.65, peak - 7, 9, roof - peak + 30);
      line(c, [x + width * 0.65 - 2, peak - 7, x + width * 0.65 + 11, peak - 7], 5, tone);
      c.beginPath();
      c.moveTo(x, base + 8);
      c.lineTo(x, roof);
      c.lineTo(x - 7, roof + 3);
      c.lineTo(x + width * (0.32 + r() * 0.33), peak);
      c.lineTo(x + width + 6, roof);
      c.lineTo(x + width, roof);
      c.lineTo(x + width, base + 8);
      c.fill();
      for (let j = 0; j < width * 1.1; j++) {
        const a = x + r() * width,
          b = roof + r() * (base - roof);
        scratch(c, r, a, b, a + 14, b - 4, 0.2 + r() * 2, '#17243c36');
      }
      for (let a = x + 12; a < x + width - 13; a += 23) {
        for (let b = roof + 11; b < base - 9; b += 29) {
          const lit = r() < 0.24;
          c.fillStyle = lit ? '#efc179' : '#262c414d';
          c.fillRect(a, b, 8, 14);
          if (lit) {
            line(c, [a + 4, b, a + 4, b + 15], 1.3, tone);
            line(c, [a, b + 5, a + 8, b + 5], 1, tone);
            wash(c, a + 4, b + 6, 23, '#ffb75a70', '#ffbf5d00');
          }
        }
      }
      x += width - 2;
    }
    if (!z) {
      c.save();
      c.translate(w * 0.154, h * 0.4);
      c.scale(h / 810, h / 810);
      shape(c, 'M-27 192 L-23 -7 -37 -7 -17 -31 0 -107 17 -31 37 -7 23 -7 30 192Z', '#515e70');
      line(c, [0, -99, 0, -122], 3, sky);
      dot(c, 0, -113, 5, 5, sky);
      dot(c, 0, 22, 17, 17, '#ffe493');
      line(c, [-8, 16, 0, 22, 3, 11], 2, sky);
      wash(c, 0, 22, 51, '#ffc07566', '#ea9b4800');
      c.restore();
    }
    c.fillStyle = gradient(c, h * 0.24, base, '#c9cedb00', '#b3babf71');
    c.fillRect(0, h * 0.24, w, base - h * 0.24);
  }
  // Old iron railings along the canal and pools on the stone.
  const quay = h * 0.714;
  for (let x = 0; x < w; x += 39) {
    line(c, [x, quay, x, quay - 37], 3, '#334053');
    dot(c, x, quay - 37, 3, 4, '#334053');
  }
  line(c, [0, quay - 33, w, quay - 33], 4, '#31394e');
  c.fillStyle = gradient(c, quay, h, '#455064', '#829296', '#697989', '#354355');
  c.fillRect(0, quay, w, h - quay);
  for (let j = 0; j < 90; j++) {
    const x = r() * w,
      y = mix(quay, h, r());
    dot(c, x, y, 40 + r() * 112, 2 + r() * 12, r() > 0.5 ? '#b8c5c930' : '#26335236');
  }
  for (let i = 0; i < 1450; i++) {
    const x = r() * w,
      y = mix(quay, h, r());
    scratch(c, r, x, y, x + r() * 87, y + r() * 4 - 2, 0.2 + r() * 2, r() > 0.37 ? '#2a2a443e' : '#f4eed353');
  }
  grain(c, w, h, 0.44);
  return c.canvas;
}

// Dome in local coordinates. Each fabric panel has its own wash and seam.
const edge = [-300, -188, -66, 66, 188, 300];
const top = (x) => -160 * Math.sqrt(Math.max(0, 1 - (x / 300) ** 2));
function canopy() {
  const c = sheet(640, 265, 2.4),
    r = random(48);
  c.translate(320, 217);
  line(c, [0, -155, 0, -192], 8, ink);
  dot(c, 0, -193, 6, 8, '#a35b33');
  const cloth = new Path2D();
  cloth.moveTo(-300, 0);
  cloth.ellipse(0, 0, 300, 160, 0, Math.PI, TAU);
  for (let j = edge.length - 1; j > 0; j--) {
    const a = edge[j],
      b = edge[j - 1];
    cloth.quadraticCurveTo((a + b) * 0.5, -39, b, 0);
  }
  cloth.closePath();
  shape(c, cloth, '#ae302a', 5, ink);
  c.save();
  c.clip(cloth);
  const colors = ['#aa2928', '#e7462e', '#da3323', '#b92125', '#832232'];
  for (let i = 0; i < 5; i++) {
    const a = edge[i],
      b = edge[i + 1];
    const panel = new Path2D();
    panel.moveTo(0, -160);
    panel.quadraticCurveTo(a * 0.94, -129, a, 0);
    panel.lineTo(b, 0);
    panel.quadraticCurveTo(b * 0.94, -129, 0, -160);
    shape(c, panel, colors[i], 2.2, '#421e2a');
    for (let n = 0; n < 34; n++) {
      const f = r() * 0.22;
      const p = new Path2D();
      p.moveTo(0, -160);
      p.quadraticCurveTo(a * 0.94 + f * 128, -122, a + f * 80, 0);
      stroke(c, p, r() * 2, r() > 0.5 ? '#61163064' : '#ffd89c40');
    }
  }
  c.fillStyle = gradient(c, -162, -8, '#ff9b4c91', '#ff753313', '#8e0b2154', '#470e2f94');
  c.fillRect(-308, -178, 616, 190);
  for (let i = 0; i < 2850; i++) {
    const x = r() * 600 - 300,
      y = -r() * 165;
    scratch(
      c,
      r,
      x,
      y,
      x + 12 + r() * 31,
      y - r() * 18,
      0.18 + r() * 1.8,
      r() > 0.54 ? '#48142760' : '#ffd1974f',
    );
  }
  c.restore();
  stroke(c, cloth, 4, ink);
  for (let j = 0; j < 3; j++) {
    c.save();
    c.translate(r() * 6 - 4, r() * 4 - 1);
    stroke(c, cloth, r() + 0.65, '#3119279f');
    c.restore();
  }
  for (const x of edge) dot(c, x, 0, 4.2, 5.6, ink);
  shape(c, 'M-138 -78 L-100 -91 -95 -59 -130 -47Z', '#b74e37', 2, ink);
  for (let i = 0; i < 6; i++)
    for (const g of [0, 31])
      line(
        c,
        [-137 + i * 6 + g * 0.2, -83 - i * 2 + g, -134 + i * 6 + g * 0.2, -74 - i * 2 + g],
        1.4,
        '#f1bd76',
      );
  for (let i = 0; i < 120; i++) {
    const x = -289 + 578 * r(),
      y = top(x);
    dot(c, x, y + 1 + r() * 7, r() * 2.2 + 1, 1, '#ffddbfce');
  }
  Pencil.rub(c, -320, -217, 640, 265, 0.91);
  return c.canvas;
}
const costumes = [
  [
    'biped',
    {
      body: 'round',
      color: 'blush',
      eyes: 'widow',
      mouth: 'hush',
      extras: 'plaits',
      outfit: 'stripes',
      nature: 'shy',
    },
  ],
  [
    'biped',
    { body: 'pear', color: 'sage', eyes: 'glasses', extras: 'beret', outfit: 'hoodie', nature: 'grumpy' },
  ],
  ['biped', {}],
  ['biped', { color: 'ochre', eyes: 'sleepless', extras: 'boat', outfit: 'raincoat', nature: 'curious' }],
  ['biped', { body: 'egg', color: 'blue', eyes: 'owl', extras: 'beanie', outfit: 'dots', nature: 'dreamy' }],
  [
    'fluff',
    {
      body: 'egg',
      color: 'rust',
      eyes: 'puppy',
      mouth: 'tooth',
      extras: 'rags',
      finish: 'velvet',
      nature: 'skittish',
    },
  ],
  [
    'fluff',
    {
      body: 'loaf',
      color: 'chalk',
      eyes: 'ragdoll',
      extras: 'bunny',
      mouth: 'seam',
      finish: 'salt',
      nature: 'dreamy',
    },
  ],
  ['fluff', {}],
  [
    'fluff',
    {
      body: 'dumpling',
      color: 'wine',
      eyes: 'cat',
      mouth: 'grin',
      extras: 'cat',
      finish: 'striped',
      nature: 'curious',
    },
  ],
  [
    'fluff',
    {
      body: 'square',
      color: 'petrol',
      eyes: 'haunt',
      extras: 'mend',
      mouth: 'needles',
      finish: 'shag',
      nature: 'grumpy',
    },
  ],
  ['ball', {}],
];

// Alternate fixed soles. A reversal can only change the next footfall.
function walk(b, tx, t) {
  const { walk: m, k, life, phase } = b;
  const clock = (t * m.tempo) / 16 + phase / TAU;
  const slot = Math.floor(clock),
    u = clock - slot;
  if (slot !== m.slot) {
    m.slot = slot;
    m.from = m.planted;
    m.planted = m.to;
    const stride = 34 * k * life.profile.stride;
    m.to = m.planted + clamp((tx - m.planted) * 0.48, -stride, stride);
    m.side = slot % 2 === 0 ? 1 : -1;
  }
  const span = m.to - m.from;
  const arc = Math.sin(u * Math.PI);
  b.x = (m.planted + mix(m.from, m.to, smooth(u))) * 0.5;
  m.offsetX = (b.x - m.planted) / k;
  m.lift = arc * clamp(Math.abs(span) / (28 * k)) * life.profile.lift;
  m.drive = arc * clamp(span / (42 * k), -1, 1);
  m.sway = m.side * m.lift;
}

function downpour(w, h, seed) {
  const r = random(seed * 13);
  return Array.from({ length: Math.round(780 * Math.max(1, w / h)) }, (_, i) => ({
    x: r() * (w + 300),
    phase: r(),
    end: h * (0.72 + 0.28 * r()),
    length: 8 + 32 * r(),
    speed: 17 + Math.floor(19 * r()),
    front: i % 13 === 0,
  }));
}

export function create(w, h, k, seed) {
  const city = town(w, h, k, seed),
    fabric = canopy(),
    rain = downpour(w, h, seed);
  const radius = Math.min(0.44 * w, 0.55 * h);
  const mirror = document.createElement('canvas');
  mirror.width = Math.ceil(w * k * 0.62);
  mirror.height = Math.ceil(h * k * 0.32);
  const reflection = mirror.getContext('2d');
  const scale = radius / 300;
  const roof = { x: w * 0.5, y: h * 0.46, radius, tilt: 0, gust: 0, dx: 0 };
  const narrow = w / h < 1.16;
  const roles = narrow ? [0, 2, 4, 5, 7, 9, 10] : costumes.map((_, i) => i);
  const actors = roles.map((i, position) => {
    const [id, traits] = costumes[i];
    const b = cast(id, seed, i, traits);
    const rear = i < 5;
    const slot = narrow ? (rear ? position - 1 : position - 4.5) : rear ? i - 2 : i - 7.5;
    b.home = slot * radius * (narrow ? 0.404 : rear ? 0.399 : 0.367);
    b.k = Math.min(
      radius * (narrow ? 1.12 : 1) * (rear ? 0.00365 : 0.00322),
      (h * (rear ? 0.33 : 0.192)) / b.actor.h,
    );
    b.x = roof.x + b.home;
    b.y = h * (rear ? 0.748 : 0.813) + radius * (rear ? 0.007 : 0.011) * Math.sin(b.phase);
    b.walk = {
      from: b.x,
      planted: b.x,
      to: b.x,
      slot: null,
      side: 1,
      offsetY: 0,
      offsetX: 0,
      lift: 0,
      sway: 0,
      drive: 0,
      reach: 0,
      tempo: 2 * Math.round(69 * b.life.profile.tempo),
    };
    b.wet = 0;
    return b;
  });
  const order = actors.slice().sort((a, b) => a.y - b.y);
  const flashes = [5.62, 12.02];
  function step(t, dt, input) {
    const u = t * beat;
    const before = roof.x;
    const gust = input.manual
      ? Number(input.down)
      : pulse((t % 16) - 6.46, 1.18) + pulse((t % 16) - 12.65, 0.91);
    const tx = input.manual ? input.x : 0.5 + 0.199 * Math.sin(2 * u) + 0.079 * Math.sin(4 * u) - gust * 0.13;
    const ty = input.manual ? input.y : 0.43 + 0.13 * Math.cos(u * 3);
    const speed = dt ? ease(7.5, dt) : 1;
    roof.x = mix(roof.x, clamp(w * tx, radius * 0.53, w - radius * 0.53), speed);
    const clearance = h * 0.74 - Math.max(...actors.map((b) => b.actor.h * b.k));
    const low = clamp(clearance, h * 0.407, h * 0.58);
    roof.y = mix(roof.y, mix(radius * 0.69, low, ty), speed);
    roof.dx = mix(roof.dx, dt ? clamp((roof.x - before) / (dt * radius), -1, 1) : 0, speed);
    roof.gust = mix(roof.gust, gust, speed);
    roof.tilt = mix(roof.tilt, 0.065 * Math.sin(u * 4) - 0.19 * roof.gust + roof.dx * 0.135, speed);
    const margin = radius * (narrow ? 0.795 : 1.074);
    const centre = clamp(roof.x + radius * (0.052 + roof.gust * 0.135), margin, w - margin);
    actors.forEach((b, i) => {
      const { life } = b;
      const drift = radius * 0.017 * Math.sin(u * 4 + b.phase);
      const padding = 59 * b.k;
      const target = clamp(centre + b.home * (1 + 0.085 * roof.gust) + drift, padding, w - padding);
      const peer = actors[i % 2 ? i - 1 : i + 1];
      walk(b, target, t);
      b.wet = mix(b.wet, smooth((Math.abs(b.x - roof.x) - radius * 0.89) / (radius * 0.15)), speed);
      Life.exchange(
        life,
        t + Math.floor(i / 2) * 0.75,
        i % 2 === 1,
        peer ? (1 - roof.gust) * (1 - b.wet) : 0,
      );
      const glance = peer && life.glance > 0.46;
      act(
        b,
        t,
        dt,
        glance ? peer.x : roof.x,
        glance ? peer.y - peer.k * peer.actor.rise : roof.y,
        0.57 * roof.gust + b.wet * 0.65,
        clamp(((target - b.x) / b.k) * 0.06, -12, 12) - roof.gust * 9,
        Math.max(...flashes.map((f) => pulse((t % 16) - f - 0.12, 0.105))) * (input.manual ? 0 : 1),
      );
    });
  }
  function drops(c, t, front) {
    const wind = 0.135 + roof.gust * 0.42 + 0.045 * Math.sin(t * beat * 3);
    const slope = Math.sin(roof.tilt);
    const cos = Math.cos(roof.tilt);
    const span = w + 300;
    c.beginPath();
    for (const d of rain) {
      if (d.front !== front) continue;
      const f = ((t * d.speed) / 16 + d.phase) % 1;
      const y = f * d.end;
      const x = ((d.x + y * 0.15 + Math.sin(t * beat * 2 + d.phase) * 32 + roof.gust * 85) % span) - 150;
      const dx = x - roof.x,
        dy = y - roof.y;
      // Intersect a slanted drop with the rotated half ellipse in canopy space.
      const a = (dx * cos + dy * slope) / scale,
        b = (dy * cos - dx * slope) / scale;
      const sweep = (wind * cos + slope) / (cos - wind * slope);
      const intercept = a - b * sweep;
      const blocked = Math.abs(intercept) < 300;
      const touched = blocked && (b >= 0 || (a / 300) ** 2 + (b / 160) ** 2 < 1);
      if (touched && !front) continue;
      const length = d.length * (1 + 0.5 * roof.gust);
      c.moveTo(x, y);
      c.lineTo(x - wind * length, y - length);
    }
    c.strokeStyle = front ? '#e1f4ffa6' : '#d8edf181';
    c.lineWidth = front ? 1.86 : 1.04;
    c.stroke();
    if (front) {
      for (const d of rain) {
        const f = ((t * d.speed) / 16 + d.phase) % 1;
        if (f > 0.105 || Math.abs(d.x - 150 - roof.x) < radius * 0.9) continue;
        const x = d.x - 150;
        c.beginPath();
        c.ellipse(x, d.end, 2 + f * 145, 1 + f * 22, 0, 0, TAU);
        c.strokeStyle = 'rgba(225,237,251,' + (0.57 - 5 * f) + ')';
        c.lineWidth = 1.2;
        c.stroke();
      }
    }
  }
  function umbrella(c, t) {
    c.save();
    c.translate(roof.x, roof.y);
    c.rotate(roof.tilt);
    c.scale(scale, scale);
    c.drawImage(fabric, -320, -217, 640, 265);
    for (let i = 0; i < 115; i++) {
      const f = ((t * (37 + (i % 17))) / 16 + ((i * 0.756) % 1)) % 1;
      const x = Math.sin(i * 32.43) * 288;
      const y = top(x) - Math.sin(f * Math.PI) * (5 + (i % 13));
      line(c, [x + f * 8, y, x + f * 9, y + 2.4], 1.6, '#effaffbd');
    }
    for (const x of edge) {
      for (let i = 0; i < 3; i++) {
        const f = ((t * 27) / 16 + i / 3 + Math.abs(x) * 0.016) % 1;
        const dx = x + f * f * 31 * (roof.gust + 0.13);
        const y = 4 + f * f * 104;
        line(c, [dx, y, dx + f * 2, y + f * 11], 2.35, 'rgba(220,244,249,' + (1 - f) + ')');
      }
    }
    c.restore();
  }
  function paint(c, t, input) {
    c.drawImage(city, 0, 0, w, h);
    const flash = input.manual ? 0 : Math.max(...flashes.map((f) => pulse((t % 16) - f, 0.29)));
    if (flash > 0) {
      c.save();
      c.globalAlpha = flash;
      const x = w * 0.86;
      line(
        c,
        [
          x + 63,
          0,
          x - 9,
          h * 0.174,
          x + 21,
          h * 0.164,
          x - 62,
          h * 0.33,
          x - 39,
          h * 0.32,
          x - 92,
          h * 0.46,
        ],
        3,
        '#fffada',
      );
      line(c, [x - 6, h * 0.224, x + 65, h * 0.266, x + 76, h * 0.32], 1.5, '#fffade');
      wash(c, x, 0, h * 0.8, '#ffffea99', '#edefef00');
      c.restore();
    }
    drops(c, t, false);
    const bottom = h * 0.806;
    const shaft = (bottom - roof.y) / scale;
    c.save();
    c.translate(roof.x, roof.y);
    c.rotate(roof.tilt);
    c.scale(scale, scale);
    const hook = 'M0 -88 V' + (shaft - 60) + 'q0 26 -18 25q-16 -1 -16 -22';
    shape(c, hook, null, 8, ink);
    shape(c, hook, null, 3, '#ba8756');
    c.restore();
    umbrella(c, t);
    dot(c, roof.x, h * 0.81, radius * 1.03, h * 0.029, '#2224365a');
    for (const b of order) {
      c.save();
      c.translate(b.x, b.y);
      c.scale(b.k, b.k);
      Characters.shadow(c, b.actor, 0.3, -1, 0.3);
      c.restore();
      portrait(c, b, t, b.wet * 0.08 + roof.gust * 0.071);
      if (b.wet > 0.31)
        for (let j = 0; j < 4; j++) {
          const f = ((t * beat * 4) / Math.PI + j * 0.25) % 1;
          dot(c, b.x + (j % 2 ? 1 : -1) * 46 * b.k, b.y - b.actor.rise * b.k + f * 27, 1.7, 3.8, '#cbe6eedb');
        }
    }
    // Mirror strips of the finished painting in the wet ground.
    const water = h * 0.831;
    reflection.drawImage(c.canvas, 0, 0, mirror.width, mirror.height);
    for (let i = 0; i < 38; i++) {
      const f = i / 38;
      const y = water + f * (h - water);
      const ripples = Math.sin(t * beat * 7 + i * 1.4) * f * 15 + Math.cos(i * 25 + t * beat * 4) * 6;
      c.globalAlpha = (0.28 - 0.17 * f) * (0.76 + 0.24 * Math.cos(i * 11));
      c.drawImage(
        mirror,
        0,
        (0.831 - (i + 1) * 0.016) * mirror.height,
        mirror.width,
        0.016 * mirror.height,
        ripples,
        y,
        w,
        (h - water) / 38 + 0.6,
      );
    }
    c.globalAlpha = 1;
    drops(c, t, true);
    const g = c.createRadialGradient(w / 2, h * 0.6, h * 0.1, w * 0.5, h * 0.57, Math.hypot(w, h) * 0.58);
    g.addColorStop(0, '#1c1b3200');
    g.addColorStop(0.59, '#11153114');
    g.addColorStop(1, '#0d132854');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  return { w, h, actors, roof, step, paint, dispose: () => dispose(actors, city, fabric, mirror) };
}
