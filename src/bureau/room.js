import * as T from 'three';
import { joint } from '../felt/cloth.js';
import { halfPi, star } from '../felt/theatre.js';
import { makeRng } from '../rng.js';

export const ink = '#253942',
  wood = '#a95631',
  oak = '#d68845',
  walnut = '#713923',
  teal = '#176165',
  mint = '#4c9f8c',
  cream = '#fff1c8',
  brass = '#edac46',
  red = '#d23220';

// A visitor from Crowd. Each wing folds about its own hinge on the body.
export function butterfly(scene, kit) {
  const body = joint(scene);
  const shadow = kit.shade(scene, 0, 0.015, 0, 0.53, 0.36, 0.34);
  kit.bead(body, [0, 0, 0], [0.026, 0.024, 0.104], walnut);
  const wings = [-1, 1].map((s) => {
    const wing = joint(body);
    for (const [x, z, w, h] of [
      [0.106, 0.042, 0.096, 0.073],
      [0.123, -0.07, 0.117, 0.098],
    ]) {
      kit.bead(wing, [x * s, 0, z], [w, 0.018, h], '#c33716');
      kit.bead(wing, [x * s, 0.009, z], [w * 0.8, 0.016, h * 0.85], '#ff8b21');
      kit.bead(wing, [x * 1.33 * s, 0.026, z], [0.018, 0.006, 0.019], cream);
    }
    return wing;
  });
  kit.bake();
  body.traverse((o) => {
    o.castShadow = false;
  });
  return (time, sim) => {
    const t = time * 0.48;
    const x = -0.7 + 1.31 * Math.cos(t),
      z = 2.26 + 0.46 * Math.sin(t * 2);
    body.visible = shadow.visible = !sim.state.trial && !sim.at(Math.round(x), Math.round(z));
    body.position.set(x, 0.84 + 0.134 * Math.sin(t * 4) + 0.038 * Math.sin(t * 21), z);
    shadow.position.set(x, 0.014, z);
    body.rotation.y = Math.atan2(1.31 * Math.sin(t), -0.92 * Math.cos(t * 2));
    wings[0].rotation.z = -(wings[1].rotation.z = 0.48 + 0.716 * Math.sin(24 * time));
    return body;
  };
}

// The inlay, marble grain and sunlight all live on one floor, even when
// the player pulls the camera back far enough to see the entire room.
export function tiles() {
  const size = 2048,
    unit = size / 24;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'),
    rng = makeRng(921);
  ctx.scale(unit, unit);
  ctx.fillStyle = '#ab9e82';
  ctx.fillRect(0, 0, 24, 24);
  for (let i = 0; i < 24; i++) {
    for (let j = 0; j < 24; j++) {
      ctx.fillStyle =
        (i + j) % 2
          ? rng.pick(['#c5d1ba', '#c4ceba', '#bfcdb9'])
          : rng.pick(['#f8e6c6', '#f4e3c3', '#f7e9cc']);
      ctx.fillRect(i + 0.008, j + 0.008, 0.984, 0.984);
      ctx.fillStyle = '#ffffff6b';
      ctx.fillRect(i + 0.012, j + 0.012, 0.976, 0.017);
      ctx.fillRect(i + 0.012, j + 0.012, 0.017, 0.976);
    }
  }
  for (let x = 1; x < 24; x++)
    for (let z = 1; z < 24; z++) {
      ctx.save();
      ctx.translate(x, z);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#fbebc8';
      ctx.fillRect(-0.066, -0.066, 0.132, 0.132);
      ctx.fillStyle = '#5d887b';
      ctx.fillRect(-0.049, -0.049, 0.098, 0.098);
      ctx.restore();
    }
  // Diffused light passing through the mullions of the side windows.
  ctx.save();
  ctx.transform(1, 0.4, -0.25, 1, 0, -3.2);
  for (let k = 0; k < 5; k++) {
    const g = ctx.createLinearGradient(0, 0, 20, 0);
    g.addColorStop(0.18, '#fff3b071');
    g.addColorStop(0.66, '#fffad361');
    g.addColorStop(1, '#fffbc900');
    ctx.fillStyle = g;
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 2; i++) ctx.fillRect(5 + j * 4.1, 2 + k * 3.65 + 1.42 * i, 3.86, 1.29);
    }
  }
  ctx.restore();
  const data = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < data.data.length; i += 4) {
    const noise = rng.r(-6, 6);
    for (let a = 0; a < 3; a++) data.data[i + a] += noise;
  }
  ctx.putImageData(data, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new T.Mesh(new T.PlaneGeometry(24, 24), new T.MeshStandardMaterial({ map: texture }));
  mesh.rotation.x = -halfPi;
  mesh.position.set(0.5, 0, 0.5);
  mesh.receiveShadow = true;
  return mesh;
}

export function fittings(kit) {
  const { block, drum, bead, thread, shade, glow, put } = kit;
  const rng = makeRng(206);
  const greens = ['#76a53d', '#2f8061', '#a8bb48', '#357951', '#65a965'];
  const folders = [teal, '#cd4930', '#f7b348', '#5b7e91', '#884a38', '#8ca684'];
  function plant(parent, x, y, z, size = 1) {
    const g = joint(parent, x, y, z);
    g.scale.setScalar(size);
    shade(g, 0, 0.009, 0, 1.42, 1.21, 0.62);
    drum(g, 0, 0.265, 0, 0.356, 0.242, 0.5, '#be502b');
    drum(g, 0, 0.49, 0, 0.397, 0.39, 0.12, '#ed8342');
    drum(g, 0, 0.395, 0, 0.34, 0.339, 0.051, cream);
    drum(g, 0, 0.55, 0, 0.346, 0.346, 0.02, walnut);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        r = rng.r(0.16, 0.43),
        h = rng.r(0.66, 1.53) - r * 0.38;
      const dx = Math.cos(a) * r,
        dz = Math.sin(a) * r;
      thread(
        g,
        [
          [0, 0.53, 0],
          [dx * 0.5, h * 0.6 + 0.26, dz * 0.5],
          [dx, h, dz],
        ],
        0.019,
        greens[3],
      );
      put(
        g,
        new T.SphereGeometry(1, 9, 6).scale(0.148, 0.32, 0.073),
        dx,
        h,
        dz,
        rng.pick(greens),
        'thread',
        0,
        -a,
        -r * 3.1,
      );
    }
  }
  function files(parent, x, y, z, n = 5, size = 1) {
    const pile = joint(parent, x, y, z);
    pile.scale.setScalar(size);
    for (let j = 0; j < n; j++) {
      const l = j * 0.073,
        dx = rng.r(-0.027, 0.027);
      block(pile, dx, l + 0.032, 0, 0.4, 0.057, 0.294, j % 2 ? '#f3d996' : cream, 0.008);
      block(pile, dx, l + 0.066, 0, 0.408, 0.014, 0.298, j % 3 ? '#c68952' : '#9a4034');
    }
    block(pile, 0.068, n * 0.036, 0, 0.02, n * 0.074 + 0.007, 0.31, '#932d1f');
  }
  function lamp(parent, x, y, z, size = 1) {
    const g = joint(parent, x, y, z);
    g.scale.setScalar(size);
    drum(g, 0, 0.027, 0, 0.098, 0.13, 0.05, brass);
    drum(g, 0, 0.21, 0, 0.021, 0.025, 0.37, brass);
    thread(
      g,
      [
        [-0.18, 0.39, 0],
        [0, 0.32, 0],
        [0.18, 0.39, 0],
      ],
      0.017,
      brass,
    );
    bead(g, [0, 0.43, 0], [0.205, 0.108, 0.111], '#0d7950', 'enamel', { detail: 18 });
    block(g, 0, 0.396, 0, 0.384, 0.068, 0.23, '#0f8654', 0.026);
    block(g, 0, 0.359, 0, 0.362, 0.021, 0.209, '#ffefaf', 0.01, 0, 'bulb');
    glow(g, 0, 0.323, 0.028, '#ffb73e', 0.58, 0.56);
  }
  function desk(parent, width = 1.32) {
    const g = parent;
    shade(g, 0, 0.008, 0, width * 1.8, 1.42, 0.65);
    block(g, 0, 0.264, 0, width - 0.105, 0.482, 0.563, wood, 0.042);
    block(g, 0, 0.072, 0, width - 0.041, 0.103, 0.622, walnut, 0.023);
    block(g, 0, 0.456, 0, width, 0.053, 0.678, brass, 0.016);
    block(g, 0, 0.523, 0, width + 0.032, 0.113, 0.694, oak, 0.036);
    for (const s of [-1, 1]) {
      block(g, s * (width * 0.5 - 0.112), 0.274, 0.274, 0.066, 0.317, 0.062, oak, 0.014);
      block(g, s * (width * 0.5 - 0.112), 0.402, 0.274, 0.083, 0.048, 0.078, brass, 0.01);
    }
    block(g, 0, 0.582, 0, width * 0.68, 0.01, 0.474, '#3c6154', 0.005);
  }
  function shelves(g, x, z, width, rows) {
    const height = rows * 0.43 + 0.18;
    shade(g, x, 0.01, z, width * 1.6, 1.65, 0.6);
    block(g, x, height * 0.5, z, width, height, 0.48, walnut, 0.03);
    for (const s of [-1, 1])
      block(g, x + s * (width * 0.5 - 0.045), height * 0.5, z + 0.23, 0.1, height, 0.19, wood, 0.024);
    for (let r = 0; r <= rows; r++) {
      const y = r * 0.43 + 0.1;
      block(g, x, y, z + 0.06, width + 0.067, 0.086, 0.6, oak, 0.015);
      if (r === rows) break;
      if (r % 3 === 0) {
        const n = Math.round(width / 0.44),
          w = (width - 0.21) / n;
        for (let i = 0; i < n; i++) {
          const u = x + w * (i - (n - 1) / 2);
          block(g, u, y + 0.216, z + 0.23, w - 0.016, 0.312, 0.19, wood, 0.017);
          block(g, u, y + 0.236, z + 0.332, w * 0.5, 0.111, 0.03, brass);
          block(g, u, y + 0.251, z + 0.353, w * 0.4, 0.05, 0.017, cream);
          block(g, u, y + 0.171, z + 0.361, w * 0.32, 0.032, 0.05, walnut);
        }
      } else {
        for (let u = x - width / 2 + 0.19; u < x + width / 2 - 0.15; u += 0.128) {
          const h = rng.r(0.23, 0.35);
          block(g, u, y + 0.043 + h / 2, z + 0.22, 0.12, h, 0.21, rng.pick(folders), 0.009);
          block(g, u, y + 0.12, z + 0.326, 0.099, 0.044, 0.01, cream);
        }
      }
    }
    block(g, x, height, z, width + 0.14, 0.083, 0.73, wood, 0.025);
    return height + 0.042;
  }
  function mug(g, x, y, z) {
    drum(g, x, y + 0.079, z, 0.078, 0.064, 0.158, cream);
    drum(g, x, y + 0.158, z, 0.067, 0.067, 0.001, walnut);
    kit.loop(g, [x + 0.073, y + 0.083, z], 0.045, 0.013, cream);
  }
  return { files, lamp, desk, plant, shelves, mug };
}

export function room(scene, kit, props) {
  const { block, drum, bead, put, thread, shade, loop, glow } = kit;
  const { files, lamp, desk, plant, shelves, mug } = props;
  scene.add(tiles());
  const back = joint(scene, 0, 0, -4.56),
    side = joint(scene, -6.21, 0, 0);
  side.rotation.y = halfPi;
  for (const wall of [side, back]) {
    block(wall, 0, 3, -0.12, 24, 6.1, 0.24, '#95b3a0');
    block(wall, 0, 0.52, 0.025, 24, 1.04, 0.088, teal);
    block(wall, 0, 0.099, 0.086, 24, 0.196, 0.12, ink);
    block(wall, 0, 1.06, 0.062, 24, 0.095, 0.19, wood);
    block(wall, 0, 1.133, 0.06, 24, 0.057, 0.22, oak);
    for (let i = -12; i <= 12; i++) block(wall, i, 0.53, 0.085, 0.067, 1, 0.086, '#2b7974');
    for (const x of wall === back ? [-4.56, -2.38, 2.25, 4.44, 8.86] : [-7, -4.64, -2.28, 0.08, 2.44]) {
      const y = 2.69;
      block(wall, x, y, 0.023, 1.65, 2.9, 0.062, '#fff0bd', 0, 0, 'bulb');
      for (const i of [-1, 0, 1])
        block(wall, x + 0.853 * i, y, 0.097, i ? 0.127 : 0.055, 2.898, 0.125, cream, 0.014);
      for (const h of [1.32, 2.19, 3.06, 3.92]) block(wall, x, h, 0.096, 1.79, 0.063, 0.147, cream, 0.009);
      block(wall, x, 1.25, 0.11, 1.98, 0.13, 0.39, oak, 0.027);
      glow(wall, x, 2.44, 0.41, '#ffde8a', 3.3, 0.33);
    }
    for (const z of [0.11, 0.26, 0.53]) shade(wall, 0, 0.004, z, 52, z * 3.2, 0.27);
  }
  for (const h of [1.48, 1.91]) {
    const path = [
      [-0.96, 0, 0.22],
      [-0.96, h - 0.24, 0.22],
      [-0.85, h - 0.056, 0.22],
      [-0.64, h, 0.22],
      [0.62, h, 0.22],
      [0.79, h - 0.058, 0.22],
      [0.89, h - 0.24, 0.22],
      [0.89, 0.07, 0.22],
    ];
    thread(back, path, 0.089, '#a95826');
    for (const x of [-0.55, 0.55]) drum(back, x, h, 0.22, 0.116, 0.116, 0.073, brass, 'x');
  }
  const clock = joint(back, -0.039, 2.84, 0.28);
  drum(clock, 0, 0, 0, 0.627, 0.627, 0.17, ink, 'z', 'thread', 60);
  drum(clock, 0, 0, 0.094, 0.574, 0.574, 0.031, cream, 'z', 'thread', 60);
  loop(clock, [0, 0, 0.11], 0.56, 0.029, brass);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    block(clock, Math.sin(a) * 0.45, Math.cos(a) * 0.45, 0.115, 0.03, 0.094, 0.023, teal, 0, -a);
  }
  const hands = [0.245, 0.411].map((h) => {
    const hand = joint(clock, 0, 0, 0.146);
    block(hand, 0, h * 0.5, 0, 0.041, h, 0.037, ink, 0.017);
    return hand;
  });
  drum(clock, 0, 0, 0.185, 0.066, 0.066, 0.064, red, 'z');
  shelves(back, 6.69, 0.37, 2.37, 6);
  shelves(back, 9.83, 0.37, 3.46, 4);
  const h = shelves(back, -3.47, 0.56, 2.41, 2);
  files(back, -3.12, h, 0.56);
  plant(back, -4.27, h, 0.56, 0.49);
  plant(scene, 5, 0, -3, 0.94);
  plant(scene, -5.23, 0, -3, 1.19);
  plant(scene, -5.05, 0, 4.15, 1.1);
  plant(scene, 6.29, 0, 2.86, 0.99);
  plant(scene, 6.75, 0, -1.42, 1.12);
  for (const x of [-3.88, 1.86, 4.9]) plant(back, x, 1.316, 0.174, 0.39);
  for (const z of [-3.1, 1.0, 4.82]) plant(side, z, 1.316, 0.174, 0.48);
  for (const x of [-2.84, 4.5]) {
    const deskGroup = joint(scene, x, 0, x < 0 ? -2.83 : 3.29);
    desk(deskGroup, 1.87);
    lamp(deskGroup, -0.66, 0.589, 0.034);
    files(deskGroup, 0.632, 0.589, -0.038, 6, 1.01);
    block(deskGroup, 0, 0.6, 0.06, 0.43, 0.022, 0.315, cream);
    mug(deskGroup, 0.319, 0.59, 0.192);
  }
  // Service cart and extra files on the edge of the playfield.
  for (const [x, z] of [
    [6.1, 0.58],
    [-3.85, -2.89],
    [5.06, 4.16],
    [-5.64, 0.24],
  ]) {
    const cart = joint(scene, x, 0, z);
    cart.rotation.y = 0.29;
    shade(cart, 0, 0.009, 0, 1.68, 1.42, 0.5);
    for (const s of [-1, 1])
      for (const d of [-1, 1]) {
        drum(cart, 0.306 * s, 0.091, 0.206 * d, 0.083, 0.083, 0.075, ink, 'z');
        drum(cart, 0.306 * s, 0.091, 0.237 * d, 0.034, 0.034, 0.025, brass, 'z');
        drum(cart, 0.315 * s, 0.404, d * 0.191, 0.02, 0.018, 0.56, brass);
      }
    for (const y of [0.176, 0.664]) {
      block(cart, 0, y, 0, 0.78, 0.067, 0.506, teal, 0.022);
      files(cart, -0.116, y + 0.039, 0.023, y > 0.5 ? 7 : 4, 0.98);
    }
  }
  // A miniature treasury seal on the wall under the clock.
  put(back, star(0.167, 0.04), 0, 1.69, 0.326, brass);
  kit.bake();
  return (time) => {
    hands[0].rotation.z = 1.29 - time / 120;
    hands[1].rotation.z = -0.58 - time / 10;
  };
}
