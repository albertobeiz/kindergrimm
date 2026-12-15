import * as T from 'three';
import { joint } from './cloth.js';
import { clamp, ease, bump, tau } from './movement.js';
import { makeRng } from '../rng.js';
import { beat, period } from '../stories/paper.js';
import { theatre, star, mod, gold, ivory, ink, crimson, teal, halfPi } from './theatre.js';

const interval = period / 12,
  runIn = 0.18,
  radius = 2.51,
  axle = 0.92,
  pad = 0.353;
const brass = '#bb722b',
  navy = '#153445',
  rose = '#8a1f2c',
  light = '#fff4bf';
const colors = ['#ffc549', '#e04439', '#50ccc3', '#f78576', '#ffedd1'];

// A scalloped velvet backdrop, with individual folds catching the footlights.
function tent(set) {
  const { scene, put, drum, bead, thread, glow } = set;
  const r = makeRng(346);
  const canopy = new T.CylinderGeometry(11, 11, 23, 320, 4, true);
  const pos = canopy.attributes.position;
  const stripes = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getX(i), pos.getZ(i)),
      v = (pos.getY(i) + 11.5) / 23;
    const wave = a * 40 + v * 0.78;
    const fold = 0.17 * Math.cos(wave) + 0.08 * Math.sin(2 * wave + 0.6) + 0.28 * Math.cos(8 * a);
    const radius = 11 + fold - 0.92 * (1 - v);
    pos.setXYZ(i, Math.sin(a) * radius, pos.getY(i), Math.cos(a) * radius);
    const dye = new T.Color(Math.cos(16 * a) > 0 ? '#711e37' : '#421830');
    dye.multiplyScalar((0.57 + 0.32 * Math.sin(wave)) * (0.4 + v * 0.75)).toArray(stripes, i * 3);
  }
  canopy.computeVertexNormals();
  canopy.setAttribute('color', new T.BufferAttribute(stripes, 3));
  const fabric = new T.Mesh(
    canopy,
    new T.MeshStandardMaterial({ side: T.BackSide, vertexColors: true, roughness: 1 }),
  );
  fabric.position.y = 10;
  scene.add(fabric);

  // The bulbs sit on sags between poles. Cut pennants point downward.
  const hangers = [];
  for (const height of [3.05, 9.3, 14.7]) {
    const count = height === 3.05 ? 8 : 6;
    for (let i = 0; i < count; i++) {
      // The front of the proscenium stays open for the travelling lens.
      if (Math.cos((i * tau) / count) < -0.01) continue;
      const point = (u) => {
        const a = ((i + u - 0.5) * tau) / count;
        const y = height - Math.sin(u * Math.PI) * (height === 3.05 ? 1.32 : 2.55);
        return [8.78 * Math.sin(a), y, -8.78 * Math.cos(a)];
      };
      thread(
        scene,
        Array.from({ length: 13 }, (_, j) => point(j / 12)),
        0.034,
        brass,
      );
      for (let j = 0; j < 12; j++) {
        const [x, y, z] = point(j / 12);
        bead(scene, [x, y - 0.134, z], [0.089, 0.117, 0.089], light, 'bulb');
        if (z < 2) glow(scene, x, y - 0.134, z, '#ff912a', 1.22, 0.55);
        if (height > 4 && j % 2 === 0) {
          const g = new T.ConeGeometry(0.416, 0.88, 4);
          g.rotateZ(Math.PI);
          g.scale(1, 0.92, 0.19);
          put(
            scene,
            g,
            x,
            y - 0.715,
            z,
            r.pick([teal, crimson, ivory, gold]),
            'thread',
            0,
            Math.atan2(-x, -z),
            r.r(-0.22, 0.22),
          );
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = side * r.r(3.35, 8.5),
        y = r.r(3.68, 12),
        z = r.r(-6.2, -2.8);
      const hook = joint(scene, x, y + 2, z);
      thread(
        hook,
        [
          [0, 5, 0],
          [0, -2, 0],
        ],
        0.009,
        brass,
      );
      put(hook, star(r.r(0.126, 0.391), 0.069), 0, -2, 0, gold, 'metal');
      hangers.push(hook);
    }
  }
  // An inlaid ring at the foot of the curtain.
  drum(scene, 0, -0.64, 0, 11.3, 11.3, 0.46, '#190f20', 'y', 'thread', 96);
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.23;
    const x = 8.6 * Math.sin(a),
      z = -8.6 * Math.cos(a);
    glow(scene, x, 0.11, z, '#ce4126', 3.3, 0.29);
    drum(scene, x, -0.246, z, 0.112, 0.22, 0.33, brass, 'y', 'metal', 10);
    bead(scene, [x, 0.04, z], [0.16, 0.19, 0.16], ivory, 'bulb');
  }
  drum(scene, 0, -0.32, 0, 5.45, 5.48, 0.61, crimson, 'y', 1, 96);
  drum(scene, 0, -0.048, 0, 5.52, 5.52, 0.092, gold, 'y', 'metal', 96);
  drum(scene, 0, -0.04, 0, 5.34, 5.34, 0.08, teal, 'y', 1, 96);
  drum(scene, 0, -0.016, 0, 4.87, 4.87, 0.044, navy, 'y', 0, 96);
  for (let i = 0; i < 72; i++) {
    const a = (tau * i) / 72;
    const x = Math.sin(a),
      z = Math.cos(a);
    bead(scene, [5.475 * x, -0.285, 5.475 * z], [0.068, 0.068, 0.068], light, 'bulb');
    if (z > 0.01) glow(scene, 5.55 * x, -0.28, 5.55 * z, '#ff8124', 0.83, 0.57);
    put(
      scene,
      new T.BoxGeometry(0.077, 0.01, 0.222),
      5.08 * x,
      0.012,
      5.08 * z,
      i % 3 === 0 ? ivory : gold,
      'thread',
      0,
      a,
    );
    if (i % 4 === 0) put(scene, star(0.206, 0.012), x * 4.52, 0.015, z * 4.52, gold, 'thread', -halfPi, 0, a);
  }
  return (t) =>
    hangers.forEach((hook, i) => {
      hook.rotation.z = 0.074 * Math.sin(t * beat * 3 + i * 1.871);
      hook.rotation.y = 0.51 * Math.sin(t * beat * 2 + i);
    });
}

function teeter(set) {
  const { scene, block, bead, put, drum, loop, shade } = set;
  const board = joint(scene, 0, axle, 0);
  shade(scene, 0, 0.026, 0, 5.8, 3.8, 0.87);
  shade(scene, 0, 0.034, 0, 3.54, 2.4, 0.91);
  block(scene, 0, 0.096, 0, 2.275, 0.18, 1.825, rose, 0.082);
  block(scene, 0, 0.203, 0, 2.114, 0.105, 1.784, brass, 0.037);
  shade(scene, 0, 0.037, 0.19, 8.9, 1.79, 0.57);
  for (const s of [-1, 1]) {
    drum(scene, 0, 0.592, 0.749 * s, 0.59, 0.59, 0.163, crimson, 'z');
    loop(scene, [0, 0.592, 0.849 * s], 0.493, 0.03, ivory);
    drum(scene, 0, axle, 0.846 * s, 0.14, 0.14, 0.097, brass, 'z', 'metal', 24);
    drum(scene, 0, axle, 0.905 * s, 0.081, 0.081, 0.043, ink, 'z', 'metal', 24);
    put(scene, star(0.262, 0.072), 0, 0.499, 0.913 * s, ivory, 'metal');
  }
  block(board, 0, 0, 0, 7.37, 0.306, 1.31, crimson, 0.078);
  block(board, 0, 0.116, 0, 7.45, 0.105, 1.363, gold, 0.039);
  block(board, 0, -0.124, 0, 7.38, 0.059, 1.29, brass, 0.016);
  for (let i = -15; i <= 15; i++) {
    const x = i * 0.215;
    bead(board, [x, -0.018, 0.656], [0.032, 0.032, 0.025], ivory);
  }
  const shadows = [],
    floor = [];
  for (const side of [-1, 1]) {
    const x = radius * side;
    block(board, x, 0.226, 0, 1.953, 0.142, 1.255, rose, 0.059);
    block(board, x, 0.305, 0, 1.882, 0.096, 1.218, '#e95735', 0.041, 0, 0);
    for (let i = -3; i <= 3; i++)
      block(board, x + i * 0.282, 0.228, 0.633, 0.118, 0.128, 0.021, ivory, 0, 0.36);
    shadows.push(shade(board, x, pad + 0.006, 0, 2.62, 1.99, 0.94));
    floor.push(shade(scene, x, 0.027, 0, 4.72, 2.82, 0.74));
    drum(board, side * 3.49, 0.018, 0, 0.235, 0.235, 1.46, gold, 'z');
    drum(board, side * 3.49, 0.018, 0.744, 0.173, 0.173, 0.049, teal, 'z');
    put(board, star(0.132, 0.027), side * 3.49, 0.018, 0.792, ivory);
  }
  return { board, shadows, floor };
}

// Short, deterministic bursts at each end of the board. A second pair
// of emitters can fire while paper from the previous landing is falling.
function confetti(scene) {
  const count = 180;
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }),
    count,
  );
  mesh.frustumCulled = false;
  scene.add(mesh);
  const temp = new T.Object3D(),
    r = makeRng(398);
  const pieces = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, new T.Color(r.pick(colors)));
    return {
      vx: r.r(-1, 1),
      y: r.r(0.7, 1.25),
      z: r.r(-2.6, 1.06),
      spin: r.r(4, 13),
      scale: r.r(0.04, 0.095),
    };
  });
  const jets = [];
  function fire(t, x, y, size) {
    jets.push({ t, x, y, size, offset: (jets.at(-1)?.offset + 45 || 0) % count });
    if (jets.length > 4) jets.shift();
  }
  function update(t) {
    let n = 0;
    for (const jet of jets) {
      const age = t - jet.t;
      if (age < 0 || age > 1.92) continue;
      for (let i = 0; i < 45; i++) {
        const p = pieces[jet.offset + i],
          speed = jet.size * p.y;
        const y = jet.y + age * (speed - 6.25 * age);
        const size = p.scale * clamp(y * 3) * clamp((1.92 - age) * 3);
        temp.position.set(jet.x + age * (p.vx * jet.size * 0.65 - jet.x * 0.27), y, age * p.z);
        temp.rotation.set(age * p.spin, i * 3 + age * p.spin, age * p.spin * 0.78);
        temp.scale.set(size, size * 1.74, 1);
        temp.updateMatrix();
        mesh.setMatrixAt(n++, temp.matrix);
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    fire,
    update,
    clear: () => {
      jets.length = 0;
    },
  };
}

export function create(canvas, seed, capture) {
  const set = theatre(canvas, capture);
  const { scene, camera, cast, actors, finish } = set;
  scene.background = new T.Color('#21142c');
  const key = new T.DirectionalLight('#ffdfb4', 2.24),
    rim = new T.DirectionalLight('#ffba71', 3.65);
  key.position.set(-4, 8, 6);
  rim.position.set(1, 5, -4);
  const footlights = new T.PointLight('#ffa665', 14, 8);
  footlights.position.set(0, 2.1, 3.8);
  scene.add(key, rim, footlights, new T.HemisphereLight('#ffe8de', '#c280a1', 0.81));
  const sway = tent(set),
    { board, shadows, floor } = teeter(set),
    paper = confetti(scene);
  const pivots = [joint(scene), joint(scene)];
  const seats = [
    [pivots[0], 'cat', 0.878, 1, { color: 0 }],
    [pivots[1], 'monster', 0.807, 3, { color: 6 }],
  ];
  let boosted, previous, next, boostAt;
  function recast(seed) {
    actors(seed, seats);
    for (const doll of cast) doll.group.position.y = -doll.bounds.cy * doll.group.scale.y;
    boosted = previous = next = -1;
    boostAt = -10;
    paper.clear();
  }
  recast(seed);

  // The receiving foot depresses the board before the other end releases.
  // A tap arms the next take-off, never changing a trajectory mid-flight.
  const clock = (t) => t + 0.531;
  function pointer(kind, input, t) {
    if (kind !== 'start') return;
    next = Math.ceil((clock(t) - runIn) / interval);
    boostAt = t;
    paper.fire(t, next % 2 ? radius : -radius, 1.02, 4);
  }

  function step(t, dt, input) {
    const time = clock(t),
      turn = Math.floor(time / interval),
      age = mod(time, interval);
    const active = turn % 2,
      side = active ? 1 : -1;
    const phase = t * beat;
    if (turn !== previous) {
      if (previous >= 0) paper.fire(t - age, -side * radius, 1.22, previous === boosted ? 7.2 : 3.37);
      previous = turn;
    }
    const automatic = turn % 12 === 2 || turn % 12 === 9;
    if ((next === turn || automatic) && boosted !== turn && age >= runIn) {
      boosted = turn;
      for (const s of [-1, 1]) paper.fire(t, s * 4.45, 0.17, 10.8);
    }
    const extra = boosted === turn;
    const u = clamp((age - runIn) / (interval - runIn)),
      arc = 4 * u * (1 - u);
    const settle = Math.max(0, age - runIn);
    const angle =
      side * 0.205 * (2 * ease(age / runIn) - 1 + 0.085 * Math.sin(29 * settle) * Math.exp(-8 * settle));
    board.rotation.z = angle;
    const aspect = camera.aspect;
    const portrait = clamp((1.05 - aspect) * 1.95);
    const altitude = 2.24 + portrait * 3.47 + (active ? 0.22 : 0) + 0.23 * Math.cos((turn * tau) / 3);
    const lift = (altitude + (extra ? 1.77 + portrait * 0.85 : 0)) * arc;
    const anticipation = bump(age, interval - 0.127, 0.154);
    const land = bump(age, 0.082, 0.107);
    const kick = bump(t - boostAt, 0.158, 0.2);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        flight = i === active,
        doll = cast[i];
      const y = flight ? lift : 0,
        weight = flight ? arc : 0;
      const centre = -doll.group.position.y;
      // Use the surface normal for the ankle on the plank. Rotate around the
      // centre of mass once released, landing flat on the same end.
      const lean = angle * (1 - ease(weight * 1.52));
      const x = radius * s * Math.cos(angle) - pad * Math.sin(angle);
      const base = axle + radius * s * Math.sin(angle) + pad * Math.cos(angle);
      const pivot = pivots[i];
      pivot.position.set(
        x - centre * Math.sin(lean) - s * weight * (extra ? 0.79 : 0.37),
        base + y + centre * Math.cos(lean),
        0.06 * Math.sin(phase * 6) * weight,
      );
      const spin = flight ? ease((u - 0.086) / 0.827) * tau : 0;
      const flip = !extra && turn % 4 === 3;
      pivot.rotation.set(
        flip ? -spin : 0,
        extra ? 0.33 * Math.sin(spin) : turn % 4 === 1 ? s * spin : 0,
        lean + (extra ? s * spin : 0),
        'ZXY',
      );
      const spinTilt = flight ? 0.37 * s * Math.sin(u * tau) * weight : 0;
      const lookX = input.manual
        ? clamp((input.x - 0.5) * 1.9 - s * 0.39, -1, 1)
        : -s * (0.78 - 0.41 * weight);
      const lookY = input.manual ? clamp((0.55 - input.y) * 2, -1, 1) : flight ? -0.75 * weight : 0.84 * arc;
      const wake = flight ? weight : 0.31 * arc;
      const action = {
        squeeze: land * (flight ? 0.141 : 0.21) + (flight ? -0.077 * weight : anticipation * 0.156),
        tilt: spinTilt + land * 0.13 * s + 0.066 * Math.sin(phase * 6 + i),
        wave: wake + kick * 0.32,
        both: flight,
        hand: -s,
        wiggle: Math.sin(phase * 32) * 0.29,
        flare: 0.47 * wake + kick * 0.37,
        smile: wake,
        blink: land,
      };
      doll.pose(t, dt, lookX, lookY, 0, i * 1.41, spinTilt, action);
      doll.group.rotation.y = -s * 0.127 + 0.18 * portrait;
      if (flight) {
        // Tuck the trailing boot, then extend the leading one before impact.
        for (const { shoe, leg, s: foot } of doll.feet) {
          const tuck = weight * (0.5 + 0.5 * foot * Math.sin(u * tau));
          shoe.position.y += 0.136 * tuck;
          shoe.position.x += foot * 0.14 * tuck;
          shoe.rotation.z = foot * 0.48 * tuck;
          leg.rotation.z = foot * 0.44 * tuck;
          leg.scale.y -= 0.24 * tuck;
        }
      }
      doll.fur.uniforms.breeze.value.z += flight ? -0.63 * Math.sin(u * tau) : 0;
      shadows[i].material.opacity = 0.99 / (1 + y * 1.88);
      floor[i].material.opacity = 0.79 / (1 + (base + y) * 0.54);
    }
    sway(t);
    paper.update(t);
    // Follow the launch, leaving both pads visible to anticipate the reply.
    const extraZoom = extra ? arc : 0;
    const span = Math.max(8.06, (9.86 - portrait * 0.99) / aspect) + extraZoom * 1.57;
    const h = 2.86 + portrait * 1.88 + 0.43 * arc + 0.82 * extraZoom;
    const distance = 15.8;
    const pan = 0.156 * Math.sin(phase * 2) + portrait * 0.29;
    const targetX = side * arc * (0.26 - 0.16 * portrait);
    camera.fov = (Math.atan(span / (2 * distance)) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    camera.position.set(
      targetX + distance * Math.sin(pan),
      h + 2.72 + 0.57 * Math.cos(phase * 2),
      distance * Math.cos(pan),
    );
    camera.lookAt(targetX, h, 0);
    footlights.intensity = 14 + 12 * kick + 9 * land;
  }
  return finish(recast, step, pointer);
}
