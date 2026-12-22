import * as T from 'three';
import { joint, tint } from './cloth.js';
import { makeRng } from '../../rng.js';

const dark = '#211822',
  thread = '#36232a',
  cream = '#f5dfb8',
  tooth = '#f8eaca',
  gold = '#e3a65a';
const lenses = ['#ac591c', '#457972', '#8b8b51', '#9f5639', '#57698c'];
const layouts = [
  [
    [-0.34, 0.075, 0.297],
    [0.34, 0.09, 0.247, 'button'],
  ],
  [
    [-0.35, 0.08, 0.23],
    [0.35, 0.08, 0.235],
  ],
  [
    [-0.365, 0.08, 0.27, 'slit'],
    [0.365, 0.08, 0.27, 'slit'],
  ],
  [[0, 0.17, 0.393]],
  [
    [-0.32, 0.045, 0.243],
    [0.32, 0.045, 0.243],
    [0, 0.43, 0.159, 'slit'],
  ],
  [
    [-0.345, 0.19, 0.294],
    [0.324, 0.08, 0.155],
  ],
  [
    [-0.34, 0.08, 0.268, 'lens'],
    [0.34, 0.08, 0.268, 'lens'],
  ],
  [
    [-0.33, 0.09, 0.267, 'sleep'],
    [0.33, 0.09, 0.272, 'sleep'],
  ],
  [
    [-0.326, 0.085, 0.17, 'bead'],
    [0.326, 0.085, 0.17, 'bead'],
  ],
  [
    [-0.37, 0.06, 0.24, 'button'],
    [0.37, 0.06, 0.26, 'button'],
  ],
  [
    [-0.32, 0.1, 0.264, 'ring'],
    [0.32, 0.15, 0.23, 'slit'],
  ],
  [
    [-0.39, 0.14, 0.245],
    [0.39, 0.14, 0.245],
    [-0.65, -0.18, 0.117, 'bead'],
    [0.65, -0.18, 0.117, 'bead'],
  ],
];

export function sockets(p) {
  return layouts[p.eyes].map(([x, y, r, type]) => ({ x, y: y * p.h, r: r * Math.min(1, p.h / 0.85), type }));
}

function button(w, parent, s) {
  const { loop, bead, thread: cord } = w;
  const black = '#29232b';
  bead(parent, [0, 0, 0.12], [0.99, 0.99, 0.34], black, 'glass');
  loop(parent, [0, 0, 0.33], 0.82, 0.102, '#584134', 'glass');
  loop(parent, [0, 0, 0.425], 0.69, 0.035, '#130f16');
  for (const d of [-1, 1]) {
    for (const a of [-1, 1]) bead(parent, [0.31 * a, 0.31 * d, 0.432], [0.142, 0.142, 0.043], '#110d14');
    const z = d < 0 ? 0.58 : 0.494;
    const c = d < 0 ? '#ebd3a6' : '#bf895f';
    cord(
      parent,
      [
        [-0.31, -0.31 * d, 0.424],
        [-0.24, -0.24 * d, z],
        [0, 0.012, z + 0.04],
        [0.23, 0.23 * d, z],
        [0.31, 0.31 * d, 0.424],
      ],
      0.07,
      c,
    );
  }
  parent.rotation.z = s * 0.19;
}

function eyeball(w, socket, p, eye, index) {
  const { loop, bead, thread: cord } = w;
  const { type } = eye;
  const globe = joint(socket);
  globe.scale.z = 0.78;
  const color = lenses[(p.rolls.eyes + index * (p.eyes === 10 ? 1 : 0)) % lenses.length];
  const beadEye = type === 'bead';
  const rim = type === 'lens';
  if (rim) {
    loop(socket, [0, 0, 0.13], 1.035, 0.13, '#c18643', 'metal');
    loop(socket, [0, 0, 0.26], 1.005, 0.046, thread);
  }
  const ivory = beadEye ? '#28202a' : type === 'slit' ? '#f7ce7d' : cream;
  bead(globe, [0, 0, 0], [1, 1, 1], ivory, 'glass', {
    detail: w.small ? 13 : 36,
    shade: (x, y, z) => 0.62 + 0.38 * Math.max(0, z) - 0.13 * x - 0.12 * Math.max(0, y),
  });
  const gaze = joint(globe);
  const iris = joint(gaze, 0, 0, 0.885);
  const slit = type === 'slit';
  if (!beadEye) {
    const darkIris = rim ? '#402e31' : tint(color, -0.78);
    bead(iris, [0, 0, -0.045], [0.629, 0.655, 0.19], darkIris, 'glass');
    bead(iris, [0, 0, 0.03], [0.584, 0.602, 0.149], color, 'glass');
    if (!w.small) {
      const rng = makeRng(p.rolls.eyes + 3);
      for (let j = 0; j < 52; j++) {
        const a = (j * Math.PI) / 26;
        const xy = (r, z) => [r * Math.cos(a), r * Math.sin(a), z];
        cord(
          iris,
          [xy(rng.r(0.32, 0.44), 0.15), xy(0.5, 0.112), xy(0.56, 0.072)],
          0.011,
          rng.pick([gold, darkIris, color]),
        );
      }
    }
    if (type === 'ring' || rim) loop(iris, [0, 0, 0.127], 0.469, 0.028, '#efca83', rim ? 'glint' : 'metal');
  }
  const pupil = w.small ? null : joint(iris);
  bead(
    pupil ?? iris,
    [0, 0, beadEye ? 0.017 : 0.105],
    [slit ? 0.134 : beadEye ? 0.49 : 0.4, slit ? 0.68 : 0.459, 0.134],
    '#141019',
    'glass',
  );
  bead(iris, [-0.17, 0.236, beadEye ? 0.158 : 0.24], [0.14, 0.155, 0.05], '#fff9e4', 'glint');
  if (!w.small) {
    bead(iris, [0.117, 0.12, beadEye ? 0.16 : 0.249], [0.055, 0.052, 0.025], '#e8e4d7', 'glint');
    bead(iris, [0.203, -0.248, beadEye ? 0.15 : 0.239], [0.04, 0.04, 0.021], '#ffe7b0', 'glint');
  }
  return { gaze, pupil };
}

export function face(w, head, p, front, eyes) {
  const { thread: cord, bead, loop } = w;
  const rng = makeRng(p.rolls.eyes + 40);
  const tracks = eyes.map((eye, i) => {
    const { x, y, r, type } = eye;
    const side = Math.sign(x) || 1;
    const socket = joint(head, x, y, front(x, y) - 0.012);
    socket.rotation.y = x * (p.e < 0.63 ? 0.2 : 0.58);
    socket.rotation.x = -y * 0.58;
    const squint = type === 'sleep' ? 0.61 : rng.r(0.94, 1.08);
    socket.scale.set(r, r * squint, r);
    bead(socket, [0, 0, -0.035], [1.145, 1.141, 0.435], tint(p.base, -0.8), 0);
    loop(socket, [0, 0, 0.077], 0.973, 0.109, thread);
    const moving = type === 'button' ? button(w, socket, side) : eyeball(w, socket, p, eye, i);
    let brow, restY;
    if (type !== 'button' && y < 0.29 && (r > 0.15 || eyes.length === 2)) {
      const by = y + r * squint + 0.085;
      restY = by;
      brow = joint(head, x, by, front(x, by) + 0.039);
      const points = [
        [-0.71, 0.075],
        [-0.35, 0.152],
        [0.08, 0.14],
        [0.57, 0.026],
      ].map(([u, v]) => {
        const bx = u * r * side,
          dy = v * r;
        return [bx, dy, front(x + bx, by + dy) - front(x, by)];
      });
      cord(brow, points, 0.027, thread);
      if (!w.small)
        cord(
          brow,
          points.map(([a, b, c]) => [a, b + 0.016, c + 0.001]),
          0.011,
          '#684534',
        );
    }
    return { socket, side, brow, restY, r, squint, ...moving };
  });

  // Short floss marks sit on the curve of the cheek, even on a pear or cube.
  for (const side of [-1, 1]) {
    if (eyes.length > 3) continue;
    for (let i = 0; i < 4; i++) {
      const x = side * (0.455 + i * 0.064),
        y = (-0.273 + 0.016 * i) * p.h;
      const at = (u, v) => [u, v, front(u, v) + 0.008];
      cord(
        head,
        [at(x - 0.019, y - 0.03), at(x, y), at(x + 0.019, y + 0.032)],
        0.014,
        i === 1 ? '#de8061' : '#bc5643',
      );
    }
  }

  const y = -p.h * (p.eyes === 3 ? 0.403 : 0.333);
  const mouth = joint(head, 0, y, front(0, y) + 0.036);
  const path = (points, size = 0.022, c = dark) =>
    cord(
      mouth,
      points.map(([x, v]) => [x, v, front(x, y + v) - front(0, y)]),
      size,
      c,
    );
  const fang = (x, yy, rot = 0) => bead(mouth, [x, yy, 0.031], [0.043, 0.084, 0.043], tooth, 0, { rot });
  const nose = (yy) => bead(mouth, [0, yy, 0.026], [0.073, 0.049, 0.048], thread, 'glass');
  switch (p.mouth) {
    case 0:
      path([
        [-0.168, 0.021],
        [-0.075, -0.02],
        [0, 0.002],
        [0.078, -0.027],
        [0.158, 0.02],
      ]);
      nose(0.096);
      path(
        [
          [0, 0.087],
          [0, 0.003],
        ],
        0.015,
      );
      fang(0.031, -0.072, -0.07);
      break;
    case 1:
      bead(mouth, [0, 0.02, -0.018], [0.242, 0.163, 0.098], '#e9b879', 0, { density: 300 });
      bead(mouth, [0, 0.09, 0.106], [0.112, 0.065, 0.059], dark, 'glass');
      cord(
        mouth,
        [
          [-0.09, -0.012, 0.075],
          [0, -0.059, 0.085],
          [0.09, -0.012, 0.075],
        ],
        0.017,
        dark,
      );
      break;
    case 2:
      nose(0.096);
      path([
        [-0.178, 0.026],
        [-0.102, -0.044],
        [0, 0.027],
        [0.099, -0.044],
        [0.18, 0.026],
      ]);
      break;
    case 3:
    case 9:
      bead(mouth, [0, 0.015, 0], [0.264, 0.122, 0.053], dark);
      for (let j = -2; j <= 2; j++) fang(0.083 * j, 0.073 - 0.008 * Math.abs(j), -0.076 * j);
      if (p.mouth === 9) bead(mouth, [0, -0.056, 0.03], [0.086, 0.053, 0.041], '#a44543');
      break;
    case 4:
      bead(mouth, [0, 0.005, 0], [0.075, 0.099, 0.042], dark);
      loop(mouth, [0, 0.006, 0.02], 0.068, 0.016, thread, 'thread', 1.25);
      break;
    case 5:
      path(
        [
          [-0.168, 0.055],
          [-0.094, -0.046],
          [0.059, -0.054],
          [0.176, 0.068],
        ],
        0.029,
      );
      break;
    case 6:
      path(
        [
          [-0.22, 0.02],
          [-0.085, -0.018],
          [0.14, 0.024],
          [0.228, 0.06],
        ],
        0.024,
      );
      for (let j = -2; j <= 2; j++)
        path(
          [
            [j * 0.073 - 0.02, -0.045],
            [j * 0.073 + 0.017, 0.062],
          ],
          0.013,
          '#c09258',
        );
      break;
    case 7:
      path(
        [
          [-0.152, -0.041],
          [-0.04, 0.03],
          [0.101, 0.018],
          [0.164, -0.015],
        ],
        0.029,
      );
      break;
    case 8:
      path([
        [-0.124, 0.016],
        [0.012, -0.039],
        [0.137, 0.042],
      ]);
      break;
  }
  return function express(life, x, y, blink, alarm) {
    for (const a of tracks) {
      if (a.gaze) {
        a.gaze.rotation.set(-0.42 * y, 0.49 * x, 0);
        if (a.pupil) a.pupil.scale.set(1 + life.pupil, 1 + life.pupil, 1);
        a.socket.scale.y = a.r * a.squint * (1 - 0.955 * blink) * (1 - 0.66 * life.lids + alarm * 0.085);
      }
      if (a.brow) {
        a.brow.rotation.z = a.side * (life.nature === 'grumpy' ? 0.36 : -0.06) + life.tilt * 0.28;
        a.brow.position.y = a.restY + (a.side < 0 ? life.left : life.right) * 0.008 - blink * 0.033;
      }
    }
    mouth.scale.x = 1 + 0.22 * life.smile - 0.1 * alarm;
    mouth.scale.y = 1 + 0.22 * alarm;
    mouth.rotation.z = 0.09 * life.smile;
  };
}
