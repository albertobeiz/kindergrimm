import * as T from 'three';
import { joint } from '../felt/cloth.js';
import { halfPi, star } from '../felt/theatre.js';
import { sealPress } from './press.js';
import { ink, oak, wood, walnut, brass, cream, teal, red } from './room.js';
import { completion, stampPoint, jobPoint } from './office.js';

export function machinery(kit, fittings) {
  const { block, drum, bead, put, shade, glow, thread } = kit;
  const { files, lamp, desk, mug } = fittings;
  const gold = '#ffcb62',
    dark = '#123e45';
  const base = 0.348;
  function belt(g, c) {
    shade(g, 0, 0.009, 0, 1.65, 1.48, 0.5);
    block(g, 0, 0.162, 0, 0.47, 0.313, 0.48, dark, 0.056);
    block(g, 0, 0.052, 0, 0.61, 0.086, 0.59, teal, 0.024);
    block(g, 0, 0.253, 0, 0.811, 0.137, 0.811, teal, 0.039);
    block(g, 0, 0.324, 0, 0.755, 0.046, 0.755, ink, 0.019);
    const open = new Set(c.neighbours.map((n) => Math.atan2(n.x - c.x, n.z - c.z)));
    for (const a of [0, halfPi, -halfPi, Math.PI]) {
      const rail = joint(g);
      rail.rotation.y = a;
      if (open.has(a)) {
        block(rail, 0, 0.258, 0.433, 0.806, 0.12, 0.139, teal);
        block(rail, 0, 0.324, 0.435, 0.752, 0.046, 0.137, ink);
        for (const s of [-1, 1]) block(rail, s * 0.381, 0.336, 0.438, 0.051, 0.057, 0.136, oak);
      } else {
        block(rail, 0, 0.317, 0.38, 0.794, 0.099, 0.068, brass, 0.016);
        block(rail, 0, 0.33, 0.418, 0.654, 0.046, 0.014, walnut);
        drum(rail, 0, 0.25, 0.429, 0.096, 0.096, 0.055, dark, 'z', 'thread', 12);
        drum(rail, 0, 0.25, 0.46, 0.065, 0.065, 0.016, brass, 'z', 'thread', 10);
        drum(rail, 0, 0.25, 0.474, 0.027, 0.027, 0.02, ink, 'z', 'thread', 6);
      }
    }
    const arrow = joint(g);
    // Two bands of ochre paint travel with the rubber belt.
    for (const s of [-1, 1]) {
      put(
        arrow,
        new T.BoxGeometry(0.181, 0.012, 0.052),
        0.076 * s,
        base + 0.003,
        0,
        '#d69d46',
        'thread',
        0,
        s * 0.56,
      );
    }
    return (time) => {
      const options = c.counter.length ? c.counter : c.press;
      const dest = options[c.laps % options.length];
      arrow.visible = !!dest;
      if (!dest) return;
      const dx = dest.x - c.x,
        dz = dest.z - c.z,
        s = ((time / 0.68) % 0.55) - 0.25;
      arrow.rotation.y = Math.atan2(dx, dz);
      arrow.position.set(dx * s, 0, dz * s);
    };
  }
  const press = (g, c) => sealPress(kit, g, () => completion(c), stampPoint);
  function counter(g) {
    const table = joint(g, 0, 0, 0.138);
    desk(table, 1.57);
    lamp(table, -0.56, 0.59, 0.014, 1.07);
    files(table, 0.57, 0.59, -0.019, 3, 0.83);
    block(table, 0, 0.286, 0.306, 0.555, 0.273, 0.076, brass, 0.026);
    block(table, 0, 0.286, 0.346, 0.491, 0.222, 0.035, teal, 0.017);
    kit.loop(table, [-0.064, 0.284, 0.366], 0.048, 0.012, cream, 'thread', 1.4);
    block(table, 0.064, 0.286, 0.368, 0.028, 0.142, 0.014, cream);
    block(table, 0.046, 0.337, 0.368, 0.043, 0.025, 0.015, cream, 0, 0.66);
    // The stone travels on the golden folder during the final appointment.
    const stone = joint(table);
    bead(stone, [-0.264, 0.652, 0.148], [0.109, 0.061, 0.09], '#75828a');
    thread(
      stone,
      [
        [-0.306, 0.624, 0.225],
        [-0.262, 0.69, 0.211],
        [-0.219, 0.711, 0.149],
      ],
      0.007,
      cream,
    );
    return (_, trial) => {
      stone.visible = !trial;
    };
  }
  function archive(g) {
    const table = joint(g, 0, 0, 0.228);
    desk(table, 1.35);
    mug(table, -0.46, 0.59, 0.022);
    const h = fittings.shelves(g, 0.52, -0.356, 0.875, 3);
    files(g, 0.427, h, -0.34, 3, 1.056);
    block(table, 0, 0.275, 0.3, 0.691, 0.258, 0.066, walnut, 0.032);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.209;
      block(table, x, 0.283, 0.34, 0.191, 0.194, 0.029, oak, 0.014);
      block(table, x, 0.293, 0.366, 0.131, 0.071, 0.03, brass);
      block(table, x, 0.299, 0.39, 0.086, 0.029, 0.012, cream);
    }
  }
  function station(g, c) {
    if (c.level > 1) {
      const badge = joint(g, 0.448, c.kind === 'press' ? 1.53 : 0.73, 0.363);
      drum(badge, 0, 0, 0, 0.147, 0.147, 0.043, red, 'z');
      put(badge, star(0.099, 0.022), 0, 0, 0.031, gold);
    }
    return { belt, press, counter, archive }[c.kind](g, c);
  }

  // Reuse a single pair of folder models across every file on the board.
  function folders(special) {
    const root = new T.Group(),
      stamp = joint(root);
    block(root, 0, 0, 0, 0.474, 0.031, 0.36, '#a82319', 0.012);
    block(root, -0.105, 0, -0.18, 0.23, 0.032, 0.069, '#cf2d20', 0.01);
    block(root, 0.004, 0.019, 0.007, 0.447, 0.021, 0.348, cream, 0.006);
    block(root, 0, 0.037, 0, 0.471, 0.014, 0.35, special ? gold : '#ed3824', 0.006);
    if (special) {
      bead(root, [-0.074, 0.108, 0], [0.115, 0.071, 0.101], '#647482');
      thread(
        root,
        [
          [-0.123, 0.11, 0.09],
          [-0.08, 0.18, 0.03],
          [-0.015, 0.16, -0.035],
        ],
        0.009,
        cream,
      );
      glow(root, 0, 0.16, 0, '#ffb520', 1.05, 0.32);
    }
    block(root, -0.068, 0.047, -0.018, 0.213, 0.009, 0.15, cream);
    for (const z of [-0.048, -0.008, 0.026]) block(root, -0.068, 0.053, z, 0.146, 0.002, 0.012, wood);
    drum(stamp, 0.135, 0.05, 0.047, 0.081, 0.081, 0.01, brass);
    drum(stamp, 0.135, 0.058, 0.047, 0.059, 0.059, 0.009, teal);
    kit.bake();
    root.traverse((o) => {
      o.castShadow = false;
    });
    return (scene) => {
      const copy = root.clone();
      scene.add(copy);
      return copy;
    };
  }
  const folder = folders(false),
    golden = folders(true);
  function track(copy, c, origin) {
    const { x, z } = jobPoint(c);
    const d = Math.min(1, c.job.age / 0.68);
    const lift = c.kind === 'counter' ? 1 : c.kind === 'archive' ? d : origin?.kind === 'counter' ? 1 - d : 0;
    copy.position.set(x, 0.369 + lift * 0.257, z + lift * 0.204);
    copy.rotation.y = ((c.job.id % 3) - 1) * 0.065;
    copy.children[0].visible = c.job.stamped;
    return copy.position;
  }
  return { station, folder, golden, track };
}
