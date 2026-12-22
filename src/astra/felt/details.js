import * as T from 'three';
import { joint, power, skin, tint } from './cloth.js';
import { makeRng } from '../../rng.js';

const thread = '#e0bd88',
  ink = '#302026',
  brass = '#cd8b34',
  tau = Math.PI * 2;
function longEar(w, parent, s, p) {
  const { small, thread: cord, add } = w;
  const h = s < 0 ? 1.32 : 1.04;
  // The shorter ear tips forward. The blanket stitches follow that fold.
  function point(t, x, z) {
    const turn = Math.max(0, t - 0.65) ** 2;
    return [
      x + s * (0.24 * t * t + turn * 0.39),
      t * h - 0.115 - turn * (s > 0 ? 1.29 : 0.32),
      z - 0.04 + 0.13 * t + turn * (s > 0 ? 2.36 : 0.1),
    ];
  }
  const width = (t) => 0.23 * Math.pow(Math.max(0, 4 * t * (1 - t)), 0.365);
  const surface = (a, b) => {
    const t = (Math.sin(b) + 1) * 0.5;
    return point(t, width(t) * Math.sin(a), width(t) * 0.67 * Math.cos(a));
  };
  add(parent, skin(surface, small ? 12 : 28, small ? 14 : 35), p.base, p.finish, {
    density: 2000,
    length: 0.028,
    repeat: [0.72, 0.88],
  });
  const patch = (u, v) => {
    const t = 0.52 + 0.36 * Math.sin(v),
      x = 0.122 * Math.sin(u) * Math.cos(v);
    return point(
      t,
      x,
      0.67 * Math.sqrt(Math.max(0, width(t) ** 2 - x * x)) + 0.026 * Math.cos(v) * Math.cos(u) + 0.004,
    );
  };
  add(parent, skin(patch, small ? 10 : 22, small ? 14 : 26), p.lining, 0, { density: 440, length: 0.018 });
  if (!small) {
    for (let i = 0; i < 27; i++) {
      const a = (i / 27) * tau;
      const t = 0.52 + 0.356 * Math.sin(a),
        x = 0.122 * Math.cos(a);
      const at = (q) =>
        point(
          t + q * Math.sin(a),
          x + q * Math.cos(a),
          0.67 * Math.sqrt(Math.max(0, width(t) ** 2 - (x + q * Math.cos(a)) ** 2)) +
            (q === 0 ? 0.025 : 0.007),
        );
      cord(parent, [at(-0.019), at(0), at(0.021)], 0.0065, thread);
    }
  }
  if (s < 0) w.loop(parent, point(0.73, -0.19, 0.01), 0.084, 0.018, brass, 'metal', 1.25);
}

function horn(w, parent, s) {
  const at = (a, t, r) => [
    s * (t * 0.32 + 0.085 * Math.sin(5 * t)) + Math.sin(a) * r,
    t * 0.725 - 0.11,
    Math.cos(a) * r - 0.16 * t * t,
  ];
  for (let i = 0; i < 5; i++) {
    const patch = skin(
      (a, v) => {
        const t = (i + power(Math.sin(v) * 0.5 + 0.5, 1)) * 0.2;
        return at(a, t, 0.24 * (1 - t) ** 0.74);
      },
      w.small ? 10 : 22,
      5,
    );
    w.add(parent, patch, i % 2 ? '#a36745' : '#edc890', 1);
  }
}

function whiskers(w, head, front) {
  for (const s of [-1, 1])
    for (let i = -1; i <= 1; i++) {
      const y = -0.2 + i * 0.043;
      w.thread(
        head,
        [
          [s * 0.55, y, front(s * 0.55, y)],
          [s * 0.866, y + 0.031 * i, 0.59],
          [s * 1.25, y + 0.125 * i, 0.51],
        ],
        0.009,
        '#dabb8c',
      );
    }
}

export function silhouette(w, head, p, front) {
  const { bead, thread: cord, small, loop } = w;
  const ears = [];
  const id = p.id === 'wildcard' ? ['alien', 'cat', 'monster', 'bunny', 'bear'][p.rolls.body % 5] : p.id;
  const rng = makeRng(p.rolls.body + 28);
  if (id === 'cat') whiskers(w, head, front);
  if (id === 'humanoid') {
    const hair = tint(p.base, -0.78);
    bead(head, [0, 0.15, -0.29], [1.055, p.h, 0.716], hair, p.finish, { density: 1800 });
    for (let j = 0; j < 15; j++) {
      const a = (tau * j) / 15;
      const z = Math.cos(a),
        back = z < 0.5;
      const b = joint(head, 0, 0, 0);
      b.rotation.y = a;
      const d = back ? 0.69 : 0.316;
      bead(
        b,
        [0, p.h * (back ? 0.041 : 0.73) + rng.r(-0.082, 0.06), 0.616],
        [0.271, d, 0.251],
        tint(hair, rng.r(-0.22, 0.023)),
        p.finish,
        { density: 300, rot: -0.31 },
      );
    }
  }
  for (const s of [-1, 1]) {
    let x = 0.46,
      y = 0.71,
      z = -0.075;
    if (id === 'bear' || id === 'cat' || id === 'monster') {
      x = 0.669;
      y = 0.574 + (p.fur ? 0.092 : 0);
    }
    if (id === 'alien' || id === 'slime') {
      x = 0.31;
      y = 0.73;
    }
    if (id === 'robot' || id === 'humanoid') {
      x = 0.954;
      y = -0.046;
      z = 0.036;
    }
    if (id === 'rock') {
      x = 0.54;
      y = 0.661;
    }
    const ear = joint(head, s * x, y * p.h, z);
    const angle = -s * (id === 'bunny' ? (s < 0 ? 0.102 : 0.24) : 0.16);
    ear.rotation.z = angle;
    ears.push({ ear, angle, s });
    switch (id) {
      case 'bunny':
        longEar(w, ear, s, p);
        break;
      case 'bear':
        bead(ear, [0, 0.179, 0], [0.347, 0.344, 0.19], p.base, p.finish, { density: 1500 });
        bead(ear, [0, 0.209, 0.115], [0.23, 0.222, 0.114], p.lining, 0, { density: 400 });
        break;
      case 'cat': {
        const patch = (a, d) => {
          const t = Math.sin(d) * 0.5 + 0.5;
          return [
            0.36 * (1 - t) * Math.sin(a) + s * 0.151 * t,
            0.84 * t - 0.185,
            0.182 * (1 - t) * Math.cos(a),
          ];
        };
        w.add(ear, skin(patch, small ? 12 : 22, 16), p.base, p.finish, { density: 990 });
        bead(ear, [0, 0.185, 0.095], [0.128, 0.237, 0.061], p.lining, 0, { rot: -s * 0.24 });
        if (s < 0) loop(ear, [-0.134, 0.281, 0.024], 0.072, 0.016, brass, 'metal');
        break;
      }
      case 'monster':
        horn(w, ear, s);
        break;
      case 'slime':
      case 'alien': {
        const tip = [s * 0.211, (id === 'slime' ? 0.42 : 0.84) * (s === 1 ? 0.83 : 1), 0.084];
        cord(ear, [[0, 0, 0], [s * 0.076, 0.31, -0.033], tip], id === 'slime' ? 0.064 : 0.031, ink);
        bead(ear, tip, [0.13, 0.14, 0.133], s === 1 ? p.trim : p.lining, 'glass');
        bead(ear, [tip[0] - 0.046, tip[1] + 0.051, 0.199], [0.029, 0.026, 0.016], thread, 'glint');
        break;
      }
      case 'robot':
        bead(ear, [0, 0, 0], [0.2, 0.35, 0.3], ink, 'metal');
        bead(ear, [0.096 * s, 0, 0], [0.18, 0.266, 0.24], brass, 'metal');
        if (s === 1) {
          cord(
            ear,
            [
              [0, 0, 0],
              [0.15, 0.632, 0],
              [0.16, 1.13, 0],
            ],
            0.021,
            ink,
          );
          bead(ear, [0.16, 1.13, 0], [0.095, 0.095, 0.095], p.lining, 'glass');
        }
        break;
      case 'rock':
        for (let i = 0; i < (s < 0 ? 3 : 1); i++) {
          const gem = new T.OctahedronGeometry(0.16, 0);
          gem.scale(0.85, 1.47 + 0.63 * i, 1);
          gem.rotateZ(-s * (0.53 - 0.28 * i));
          gem.translate(-s * 0.165 * i, 0.076 + 0.051 * i, 0);
          w.add(ear, gem, i % 2 ? p.trim : p.lining, 'metal');
        }
        break;
      case 'humanoid':
        bead(ear, [0, 0, 0], [0.164, 0.228, 0.175], p.base, 0);
        loop(ear, [0.034, -0.21, 0.097], 0.074, 0.016, brass, 'metal');
        break;
    }
  }
  return (t, life, signal) => {
    for (const { ear, s, angle } of ears) {
      if (id === 'robot' || id === 'rock' || id === 'humanoid') continue;
      const flick = Math.max(0, Math.sin(t * 2.9 + s * 1.12)) ** 19;
      ear.rotation.z = angle + life.swing * 0.57 - s * (0.062 * flick + 0.095 * signal);
      ear.rotation.x = 0.032 * Math.sin(t * 1.76 + s) + life.drag * 0.31 + flick * 0.083;
    }
  };
}

function crown(w, parent) {
  const n = 7;
  const points = [];
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n;
    const x = Math.sin(a),
      z = Math.cos(a);
    points.push(new T.Vector2(x * 0.278, z * 0.278));
    w.bead(parent, [x * 0.281, 0.33, z * 0.281], [0.031, 0.037, 0.031], brass, 'metal');
  }
  const top = (a, b) => {
    const t = 0.5 + 0.5 * Math.sin(b),
      r = 0.22 + 0.06 * t;
    return [r * Math.sin(a), t * (0.33 - 0.176 * Math.abs(Math.sin(n * a * 0.5))), r * Math.cos(a)];
  };
  const walls = skin(top, 56, 4);
  w.add(parent, walls, brass, 'metal');
  const inside = walls.clone();
  inside.scale(0.95, 1, 0.95);
  for (let i = 0; i < inside.index.count; i += 3) {
    const k = inside.index.getX(i);
    inside.index.setX(i, inside.index.getX(i + 1));
    inside.index.setX(i + 1, k);
  }
  inside.computeVertexNormals();
  w.add(parent, inside, '#704023', 'metal');
  w.thread(
    parent,
    points.map((q) => [q.x * 0.82, 0.026, q.y * 0.82]),
    0.027,
    '#e7b665',
    'metal',
    true,
  );
}

export function ornaments(w, head, p, front, eyes) {
  const { thread: cord, bead, loop } = w;
  const top = joint(head, 0, p.h - 0.064, 0);
  const curve = (x, y) => [x, y, front(x, y) + 0.036];
  if (p.extras === 1) {
    top.rotation.z = 0.14;
    crown(w, top);
  } else if (p.extras === 2) {
    // On a single socket the bridge becomes a monocle chain.
    if (eyes.length === 1) {
      const z = p.d + 0.28;
      loop(head, [0, eyes[0].y, z], 0.477, 0.024, brass, 'metal');
      cord(
        head,
        [
          [0.47, eyes[0].y, z],
          [0.52, -0.217, z - 0.043],
          [0.77, -0.411, 0.648],
          [0.917, -0.02, 0.108],
        ],
        0.013,
        brass,
        'metal',
      );
    } else {
      const rings = eyes.slice(0, 2).map(({ x, y, r }) => {
        const s = Math.sign(x),
          radius = Math.min(Math.abs(x) - 0.025, Math.max(0.253, r + 0.081));
        const z = front(x, y) + r * 0.91;
        const g = joint(head, x, y, z);
        g.rotation.y = s * 0.18;
        loop(g, [0, 0, 0], radius, 0.023, '#b87c40', 'metal');
        cord(
          head,
          [
            [x + s * radius, y, z - 0.18 * radius],
            [s * 0.91, y, 0.618],
            [s * 1.001, 0.06, 0.02],
          ],
          0.018,
          '#a26b3e',
          'metal',
        );
        return [x - s * radius, y + 0.014, z + 0.176 * radius];
      });
      const [a, b] = rings;
      cord(head, [a, [0, (a[1] + b[1]) / 2 + 0.056, (a[2] + b[2]) / 2 + 0.02], b], 0.021, ink);
    }
  } else if (p.extras === 3) {
    for (let i = -1; i <= 1; i++) {
      const tip = [i * 0.154, 0.368 - 0.09 * Math.abs(i), 0];
      cord(top, [[0, 0, 0], [i * 0.075, 0.132, -0.016], tip], 0.034, tint(p.base, -0.4));
      bead(top, tip, [0.056, 0.059, 0.058], p.lining, 0);
    }
  } else if (p.extras === 4) {
    cord(
      top,
      [
        [0, 0, 0],
        [-0.072, 0.27, 0],
        [0.01, 0.575, 0.09],
      ],
      0.017,
      '#424236',
    );
    for (let s of [-1, 1])
      bead(top, [s * 0.14, 0.56, 0.091], [0.202, 0.081, 0.087], s === 1 ? '#98aa5e' : '#64854c', 0, {
        rot: s * 0.51,
        density: 210,
      });
  } else if (p.extras === 5) {
    const g = joint(head, ...curve(0.625, 0.46 * p.h));
    g.rotation.y = 0.6;
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6;
      bead(g, [Math.cos(a) * 0.143, Math.sin(a) * 0.143, 0], [0.124, 0.068, 0.064], '#ecbe89', 0, {
        rot: a,
        density: 210,
      });
    }
    bead(g, [0, 0, 0.059], [0.099, 0.098, 0.067], brass, 1);
  } else if (p.extras === 6) {
    for (const s of [-1, 1])
      for (const d of [-1, 1]) {
        const g = joint(head, ...curve(s * 0.695, d * 0.506 * p.h));
        g.rotation.y = 0.63 * s;
        g.rotation.x = -d * 0.52;
        bead(g, [0, 0, 0], [0.083, 0.081, 0.049], brass, 'metal');
        cord(
          g,
          [
            [-0.048, -0.029, 0.045],
            [0.051, 0.025, 0.048],
          ],
          0.014,
          ink,
        );
      }
  } else if (p.extras === 7) {
    const g = joint(head, ...curve(-0.421, 0.613 * p.h));
    g.rotation.y = -0.49;
    g.rotation.z = -0.42;
    g.rotation.x = -0.53;
    bead(g, [0, 0, 0], [0.251, 0.071, 0.043], '#dca871', 1);
    bead(g, [0, 0, 0.036], [0.082, 0.072, 0.022], '#c78252', 0);
    for (const d of [-1, 1])
      for (const u of [1, 2]) bead(g, [d * (0.088 + u * 0.049), 0.008, 0.046], [0.012, 0.013, 0.008], thread);
  }
  const angle = top.rotation.z;
  return (life) => {
    top.rotation.z = angle + life.drag * 0.61;
  };
}
