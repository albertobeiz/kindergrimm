import * as T from 'three';
import { joint, materials } from '../felt/cloth.js';
import { props } from '../felt/theatre.js';
import { build } from '../felt/doll.js';
import { pattern } from '../felt/patterns.js';
import { ease } from '../felt/movement.js';
import { room, fittings, butterfly, brass, red, ink } from './room.js';

// Common set, light rig and felt applicants for both offices.
export function interior(canvas, setting = room) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.07;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  scene.background = new T.Color('#e9dbb9');
  const sun = new T.DirectionalLight('#ffefd5', 2.45);
  sun.position.set(-5.4, 9.7, 3.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, bottom: -8.8, top: 8.8, near: 0.1, far: 32 });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00032;
  const bounce = new T.DirectionalLight('#fff1ca', 1.24);
  bounce.position.set(1, 4, -6);
  scene.add(sun, bounce, new T.HemisphereLight('#fff6ed', '#e3b4b1', 1.49));
  const mats = materials();
  mats.enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 });
  const kit = props(mats),
    furniture = fittings(kit);
  const clock = setting?.(scene, kit, furniture);
  const fly = setting && butterfly(scene, kit);
  const actors = [];
  function character(parent, id, x, y, z, size, angle, options = {}) {
    const model = pattern(id);
    Object.assign(model.rolls, { fur: 1 }, options);
    const doll = build(model, mats, true, 'deferred');
    const root = joint(parent, x, y, z);
    root.add(doll.group);
    doll.group.scale.setScalar(size);
    doll.group.rotation.y = angle;
    doll.group.traverse((o) => {
      o.castShadow = false;
    });
    kit.shade(root, 0, 0.012, 0, size * 3.4, size * 2.31, 0.68);
    const actor = { doll, root, size, jump: -10, phase: (actors.length + 1) * 2.391, walk: 0 };
    actors.push(actor);
    return actor;
  }
  return { renderer, scene, sun, mats, kit, furniture, clock, fly, actors, character };
}

export function reception({ scene, kit, character }, sim) {
  const queue = [];
  const line = joint(scene);
  for (const [id, size, options] of [
    ['slime', 0.4, { color: 14, body: 0, extras: 7, eyes: 1 }],
    ['bunny', 0.385, {}],
    ['alien', 0.369, {}],
    ['bear', 0.338, {}],
    ['monster', 0.371, { color: 3 }],
    ['robot', 0.339, {}],
  ])
    queue.push(character(line, id, 0, 0, 0, size, 1.05, options));
  // The applicant has a folded paper boat with a pennant.
  const boat = joint(queue[0].doll.head, 0.016, 1.055, 0.179);
  boat.rotation.z = -0.13;
  const fold = (points, z, color) => {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    kit.put(boat, new T.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false }), 0, 0, z, color);
  };
  fold(
    [
      [-0.44, 0.08],
      [0, 0.553],
      [0.37, 0.094],
    ],
    0,
    '#fff0cc',
  );
  fold(
    [
      [-0.38, -0.082],
      [-0.687, 0.272],
      [0.677, 0.272],
      [0.37, -0.082],
    ],
    0.07,
    '#e6bc7e',
  );
  fold(
    [
      [-0.38, -0.082],
      [-0.683, 0.272],
      [0.3, -0.082],
    ],
    0.12,
    '#fff6db',
  );
  fold(
    [
      [0.38, -0.082],
      [0.671, 0.272],
      [-0.179, -0.082],
    ],
    0.17,
    '#ffebbd',
  );
  kit.drum(boat, 0, 0.585, 0, 0.016, 0.016, 0.52, ink);
  fold(
    [
      [0, 0.85],
      [0.31, 0.769],
      [0, 0.66],
    ],
    0,
    red,
  );
  const ropes = joint(line);
  const waiting = [
    [-3, 2],
    [-3, 3],
    [-3, 4],
    [-2, 4],
    [-1, 4],
    [0, 4],
  ];
  for (const s of [-1, 1]) {
    const points =
      s === 1
        ? [
            [-2.44, 1.79],
            [-2.44, 3.45],
            [-0.95, 3.45],
            [0.35, 3.45],
          ]
        : [
            [-3.57, 1.79],
            [-3.57, 3.16],
            [-3.57, 4.55],
            [-2.17, 4.55],
            [-0.81, 4.55],
            [0.35, 4.55],
          ];
    for (const [i, [x, z]] of points.entries()) {
      kit.drum(ropes, x, 0.032, z, 0.109, 0.139, 0.062, brass);
      kit.drum(ropes, x, 0.26, z, 0.032, 0.044, 0.486, brass);
      kit.bead(ropes, [x, 0.538, z], [0.078, 0.078, 0.078], brass);
      if (i) {
        const [u, v] = points[i - 1];
        kit.thread(
          ropes,
          [
            [u, 0.46, v],
            [(x + u) / 2, 0.298, (z + v) / 2],
            [x, 0.46, z],
          ],
          0.031,
          red,
        );
      }
    }
  }
  kit.bake();
  boat.traverse((o) => {
    o.castShadow = false;
  });
  let lastServed,
    stepAt = -10;
  function waitingLine(t) {
    const trial = sim.state.trial;
    if (trial) {
      line.visible = true;
      ropes.visible = false;
      queue.forEach((actor, i) => {
        actor.root.visible = i === 0;
      });
      const visitor = queue[0];
      visitor.root.position.set(trial.x, 0, trial.z + 0.964);
      visitor.root.scale.setScalar(1);
      visitor.doll.group.rotation.y = 1.08;
      visitor.walk = 0;
      return;
    }
    const counter = sim.at(-3, 1);
    line.visible = counter?.kind === 'counter';
    if (!line.visible) return;
    const served = counter.served ?? counter.done;
    if (lastServed !== undefined && lastServed !== served) stepAt = t;
    lastServed = served;
    const step = ease((t - stepAt) / 0.84);
    let n = 0;
    while (n < waiting.length && !sim.at(...waiting[n])) n++;
    ropes.visible = n === waiting.length;
    for (let i = 0; i < queue.length; i++) {
      const actor = queue[(served + i) % queue.length],
        last = i === n - 1;
      actor.root.visible = i < n;
      if (!actor.root.visible) continue;
      const [x, z] = waiting[i],
        [u, v] = waiting[i + 1] ?? [1, 4];
      actor.root.position.set(x + (u - x) * (1 - step), 0, z + (v - z) * (1 - step));
      actor.root.scale.setScalar(last ? Math.max(0.01, step) : 1);
      actor.walk = -Math.sin(step * Math.PI);
      actor.doll.group.rotation.y = i < 2 ? 1.02 : i === 2 ? 0.34 : -0.38;
    }
  }
  return waitingLine;
}
