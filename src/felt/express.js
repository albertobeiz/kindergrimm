import * as T from 'three';
import { joint } from './cloth.js';
import { clamp, ease, bump, tau } from './movement.js';
import { makeRng } from '../rng.js';
import { beat } from '../stories/paper.js';
import { theatre, star, mod, gold, ivory, ink, crimson, teal, halfPi } from './theatre.js';

const offsets = [0, 3.396, 6.24];
const radius = 14,
  snow = '#e1e4fd',
  wood = '#6e3a32',
  dark = '#213044',
  red = '#c22519';
const onTrack = (group, angle, r = radius) => {
  group.position.set(Math.sin(angle) * r, 0, Math.cos(angle) * r);
  group.rotation.y = angle;
};

function valley(set) {
  const { scene, put, block, drum, bead, glow, shade } = set,
    rng = makeRng(41);
  scene.fog = new T.FogExp2('#9d7688', 0.029);
  const sky = new T.Mesh(
    new T.SphereGeometry(86, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;
      void main(){
        float y=normalize(dir).y;
        vec3 c=mix(vec3(1.,.72,.52),vec3(.63,.39,.61),smoothstep(.0,.23,y));
        c=mix(c,vec3(.083,.103,.285),smoothstep(.16,.52,y));
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  );
  scene.add(sky);
  drum(scene, 0, -0.17, 0, 46, 46, 0.3, snow, 'y', 'thread', 80);
  const far = joint(scene);
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36,
      r = rng.r(33, 39),
      h = rng.r(3, 10);
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    drum(far, x, h / 2 - 0.2, z, 0.2, 6, h, rng.pick(['#37385c', '#555377', '#625781']), 'y', 'thread', 8);
    drum(far, x, h * 0.805 - 0.05, z, 0.12, 2.88, h * 0.44, '#e1cce3', 'y', 'thread', 8);
  }
  for (let i = 0; i < 112; i++) {
    const a = i * 2.39996,
      r = i < 63 ? rng.r(1, 10.6) : rng.r(28, 32);
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    const h = rng.r(1.05, r > 21 ? 6.6 : 4.7);
    const pine = rng.pick(['#163244', '#184448', '#2e4d59', '#164551']);
    drum(far, x, 0.16 * h, z, 0.041 * h, 0.05 * h, 0.34 * h, wood, 'y', 'thread', 7);
    for (let k = 0; k < 3; k++) {
      const width = (0.29 - k * 0.055) * h,
        y = h * (0.34 + k * 0.19);
      drum(far, x, y, z, 0.015 * h, width, 0.45 * h, pine, 'y', 'thread', 10);
      drum(far, x, y + h * 0.06, z, 0.012 * h, 0.95 * width, 0.417 * h, snow, 'y', 0, 10);
    }
    bead(far, [x, 0.04, z], [h * 0.46, 0.18 * h, h * 0.42], snow);
    if (i < 63 && h > 2.7) shade(scene, x, -0.011, z, h * 1.7, h * 1.58, 0.48);
  }
  // Lit windows and snow-covered roofs on the far side of the loop.
  for (let i = 0; i < 12; i++) {
    const house = joint(scene);
    onTrack(house, (tau * i) / 12 + 0.16, 9.3);
    const wall = rng.pick(['#8d3932', '#284956', '#884339']);
    block(house, 0, 0.68, 0, 1.9, 1.45, 1.6, wall);
    for (const s of [-1, 1]) {
      block(house, s * 0.54, 1.68, 0, 1.51, 0.25, 2.04, snow, 0.07, -s * 0.648);
      block(house, s * 0.46, 0.73, 0.81, 0.39, 0.47, 0.045, '#ffb643', 0, 0, 'bulb');
      block(house, s * 0.46, 0.73, 0.848, 0.04, 0.48, 0.02, wood);
      glow(house, s * 0.46, 0.75, 0.93, '#ff7630', 1.8, 0.72);
    }
    block(house, -0.57, 1.98, -0.3, 0.28, 0.84, 0.29, wall);
    block(house, -0.57, 2.42, -0.3, 0.36, 0.15, 0.39, snow);
    put(house, new T.CylinderGeometry(1.05, 1.05, 1.6, 3), 0, 1.07, 0, wall, 'thread', halfPi);
  }
  // Rotate sleepers in the track frame, then bake them together.
  for (let i = 0; i < 144; i++) {
    const a = (tau * i) / 144;
    put(
      scene,
      new T.BoxGeometry(0.265, 0.12, 2.03),
      radius * Math.sin(a),
      0.04,
      radius * Math.cos(a),
      wood,
      'thread',
      0,
      a,
    );
    const r = radius + rng.pick([1, -1]) * rng.r(1.38, 2.37);
    bead(
      scene,
      [r * Math.sin(a), -0.04, r * Math.cos(a)],
      [rng.r(0.24, 0.86), rng.r(0.09, 0.38), 0.62],
      snow,
    );
  }
  for (const s of [-1, 1]) {
    put(scene, new T.TorusGeometry(radius + s * 0.71, 0.072, 8, 224), 0, 0.14, 0, dark, 'thread', halfPi);
    put(scene, new T.TorusGeometry(radius + s * 0.71, 0.036, 7, 224), 0, 0.18, 0, '#a78064', 'metal', halfPi);
  }
  for (let i = 0; i < 42; i++) {
    const a = (tau * i) / 42,
      r = radius + rng.r(2.6, 4.4);
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    const h = rng.r(0.24, 0.74);
    for (let k = 0; k < 4; k++) {
      const b = rng.r(-0.45, 0.45);
      bead(scene, [x + b, 0.04, z + k * 0.11], [0.42, h * rng.r(0.4, 1), 0.47], snow);
    }
    if (i % 2 === 0) {
      drum(scene, x, h, z, 0.024, 0.73 * h, 1.45 * h, '#184448', 'y', 'thread', 9);
      drum(scene, x, 1.24 * h, z, 0.02, 0.57 * h, 1.16 * h, snow, 'y', 'thread', 9);
      bead(scene, [x, 0.86 * h, z + 0.53 * h], [0.073, 0.076, 0.073], red);
      bead(scene, [x + 0.13, 0.81 * h, z + 0.53 * h], [0.059, 0.061, 0.061], crimson);
    }
  }
  return sky;
}

function carriage(set, i) {
  const { scene, block, drum, loop, bead, shade, put, glow } = set;
  const root = joint(scene),
    body = joint(root),
    wheels = [];
  const engine = i === 0,
    len = engine ? 3.58 : 2.48,
    paint = [red, teal, '#d08b22'][i];
  const wheel = radius / 30,
    axle = 0.21 + wheel;
  shade(root, 0, 0.018, 0.12, len * 2.15, 5.25, 0.95);
  shade(root, 0, 0.224, 0, len * 1.81, 3.99, 0.91);
  block(body, 0, 0.89, 0, len, 0.29, 1.85, dark, 0.076);
  block(body, 0, 1.063, 0, len + 0.055, 0.125, 1.91, gold, 0.04);
  block(body, 0, 0.804, 0, len + 0.13, 0.116, 1.91, paint, 0.036);
  for (const side of [-1, 1]) {
    block(body, side * len * 0.5, 0.786, 0, 0.4, 0.16, 0.47, ink);
    for (let k = 0; k < (engine ? 3 : 2); k++) {
      const cx = engine ? (k - 1) * 1.14 : (k - 0.5) * 1.47;
      const hub = joint(root, cx, axle, side * 0.811);
      wheels.push(hub);
      drum(hub, 0, 0, 0, wheel, wheel, 0.237, ink, 'z');
      drum(hub, 0, 0, side * 0.123, 0.378, 0.378, 0.051, crimson, 'z');
      loop(hub, [0, 0, side * 0.159], 0.351, 0.026, gold);
      for (let j = 0; j < 4; j++)
        block(hub, 0, 0, side * 0.166, 0.067, 0.68, 0.052, '#801a19', 0, (j * Math.PI) / 4);
      drum(hub, 0, 0, side * 0.19, 0.129, 0.129, 0.093, gold, 'z', 'metal', 16);
      bead(hub, [0, 0, side * 0.237], [0.081, 0.081, 0.052], dark);
    }
  }
  const seat = joint(body, engine ? -0.932 : 0, engine ? 1.235 : 1.123);
  shade(body, engine ? -0.93 : 0, engine ? 1.628 : 1.729, 0, 2.2, 2.28, 0.92);
  if (engine) {
    // Boiler, bands and a little headlamp on the smokebox door.
    block(body, -0.963, 1.31, 0, 1.62, 0.52, 1.73, teal, 0.052);
    block(body, -0.963, 1.58, 0, 1.67, 0.086, 1.79, gold, 0.04);
    drum(body, 0.69, 1.575, 0, 0.569, 0.569, 1.912, paint, 'x');
    for (const x of [-0.186, 0.15, 1.194, 1.582])
      drum(body, x, 1.575, 0, 0.59, 0.59, 0.076, gold, 'x', 'metal');
    drum(body, 1.655, 1.575, 0, 0.513, 0.513, 0.17, dark, 'x');
    drum(body, 1.749, 1.575, 0, 0.317, 0.317, 0.1, gold, 'x', 'metal');
    drum(body, 1.812, 1.575, 0, 0.242, 0.242, 0.055, '#fff4bf', 'x', 'bulb');
    glow(body, 1.94, 1.575, 0, '#ffb431', 1.96, 0.79);
    for (let n = 0; n < 12; n++) {
      const a = (tau * n) / 12;
      bead(body, [1.748, 1.575 + 0.437 * Math.sin(a), 0.437 * Math.cos(a)], [0.034, 0.037, 0.037], gold);
    }
    for (const s of [-1, 1]) {
      drum(body, 0.657, 1.54, s * 0.61, 0.043, 0.043, 1.79, gold, 'x', 'metal', 10);
      put(body, star(0.2, 0.042), -0.91, 1.33, s * 0.9, ivory);
      drum(body, 1.883, 0.909, s * 0.63, 0.16, 0.16, 0.26, ink, 'x');
    }
    drum(body, 0.38, 2.104, 0, 0.138, 0.17, 0.27, gold);
    bead(body, [0.38, 2.251, 0], [0.155, 0.087, 0.155], gold);
    drum(body, 1.159, 2.235, 0, 0.156, 0.22, 0.38, dark);
    drum(body, 1.159, 2.521, 0, 0.29, 0.15, 0.314, dark);
    drum(body, 1.159, 2.675, 0, 0.318, 0.318, 0.108, gold);
    drum(body, 1.159, 2.743, 0, 0.247, 0.247, 0.057, ink);
    const headlight = new T.PointLight('#ffad45', 4, 4.7);
    headlight.position.set(2.15, 1.39, 0);
    body.add(headlight);
  } else {
    block(body, 0, 1.356, 0, 2.366, 0.64, 1.79, paint, 0.08);
    block(body, 0, 1.667, 0, 2.406, 0.113, 1.845, ivory, 0.046);
    for (const s of [-1, 1]) {
      for (let k = -2; k <= 2; k++) {
        if (k % 2 === 0) put(body, star(0.176, 0.034), k * 0.434, 1.35, s * 0.91, ivory);
        else block(body, k * 0.434, 1.35, s * 0.908, 0.073, 0.53, 0.034, gold);
      }
    }
  }
  return { root, body, seat, wheels, wheel };
}

// Snow stays in the world as the camera travels through it. The exhaust
// remembers the position of the chimney when each soft puff escaped.
function weather(set) {
  const { scene } = set;
  const rng = makeRng(654),
    temp = new T.Object3D();
  const flakes = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: '#fff4e0' }),
    1900,
  );
  const fall = Array.from({ length: flakes.count }, () => [
    rng.r(-26, 26),
    rng.r(0, 14),
    rng.r(-26, 26),
    rng.r(0.011, 0.043),
    rng.ri(1, 3),
  ]);
  const steam = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ color: '#ffeced', roughness: 1 }),
    72,
  );
  for (const mesh of [steam, flakes]) {
    scene.add(mesh);
    mesh.frustumCulled = false;
  }
  return (t, phase, age) => {
    for (let i = 0; i < fall.length; i++) {
      const [x, y, z, r, s] = fall[i],
        h = mod(y - (phase * 14 * s) / tau, 14);
      temp.position.set(x + 0.42 * Math.cos(phase * 3 + i), h, z + 0.65 * Math.sin(phase * 2 + i));
      temp.scale.setScalar(r * clamp(h * 3) * clamp(14 - h));
      temp.updateMatrix();
      flakes.setMatrixAt(i, temp.matrix);
    }
    let n = 0;
    for (let i = 0; i < 12; i++) {
      const jet = i >= 7;
      const life = jet ? (age - (i - 7) * 0.078) / 1.12 : mod(t * 4 + i, 7) / 7;
      if (life < 0 || life >= 1) continue;
      const angle = phase - beat * life * (jet ? 1.12 : 1.75);
      const x = 1.159 + life * (jet ? 1.63 : 2.6);
      const z = radius - 2.1 * life + 0.14 * Math.sin(life * 7 + i);
      const y = 2.896 + life * (jet ? 6.7 : 4.71);
      const r =
        (0.132 + 0.46 * life + (jet ? 0.18 : 0)) * ease(life / 0.057) * (1 - ease((life - 0.56) / 0.44));
      for (let j = 0; j < 6; j++) {
        const angle2 = (tau * j) / 5 + i + life;
        const spread = j === 5 ? 0 : r * 0.61;
        temp.position.set(
          x * Math.cos(angle) + z * Math.sin(angle) + spread * Math.sin(angle2),
          y + spread * Math.cos(angle2),
          z * Math.cos(angle) - x * Math.sin(angle) + spread * Math.cos(3 * angle2),
        );
        temp.scale.setScalar(r * (j === 5 ? 0.77 : 0.51 + 0.14 * Math.sin(i + j * 7)));
        temp.updateMatrix();
        steam.setMatrixAt(n++, temp.matrix);
      }
    }
    steam.count = n;
    flakes.instanceMatrix.needsUpdate = steam.instanceMatrix.needsUpdate = true;
  };
}

export function create(canvas, seed, capture) {
  const set = theatre(canvas, capture);
  const { scene, camera, cast, actors, finish } = set;
  const sky = valley(set);
  const cars = [0, 1, 2].map((i) => carriage(set, i));
  const animateWeather = weather(set);
  const key = new T.DirectionalLight('#ffdfaa', 2.52),
    rim = new T.DirectionalLight('#ffc5a4', 2.28);
  scene.add(key, rim, new T.HemisphereLight('#ffe9e8', '#94a7fc', 1.18));
  let whistle, drag, yaw, tilt, manualUntil;
  function recast(seed) {
    actors(seed, [
      [cars[0].seat, 'bunny', 0.793, 1],
      [cars[1].seat, 'bear', 0.756, 3],
      [cars[2].seat, 'monster', 0.819, 2],
    ]);
    whistle = -100;
    manualUntil = -100;
    drag = null;
    yaw = tilt = undefined;
  }
  recast(seed);
  const target = new T.Vector3();
  function pointer(kind, input, t) {
    if (kind === 'start') {
      drag = { x: input.x, y: input.y, yaw, tilt, moved: false };
    } else if (kind === 'move') {
      if (!drag || !input.down || drag.x === undefined) return;
      const dx = input.x - drag.x,
        dy = input.y - drag.y;
      if (Math.hypot(dx, dy) > 0.015) drag.moved = true;
      if (drag.moved) {
        drag.angle = clamp(drag.yaw - dx * 2.52, -0.37, 1.48);
        drag.height = clamp(drag.tilt + dy * 0.86, 0.04, 0.62);
        manualUntil = t + 2;
      }
    } else if (drag) {
      if (!drag.moved) whistle = t;
    }
  }
  // Fit a moving envelope around the wheels and ears in perspective.
  // Panning the lens keeps the train centred without straightening the curve.
  const corner = new T.Vector3();
  function frameTrain(phase, close) {
    camera.updateMatrixWorld();
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity,
      top = -Infinity;
    for (const i of cars.keys()) {
      const a = phase - offsets[i] / radius;
      const half = i === 0 ? 2.02 : 1.24;
      for (const x of [-half, half])
        for (const z of [-1, 1])
          for (const y of [0.15, i === 0 ? 3.84 : 3.64]) {
            const end = i === 0 && x > 0 && y > 1;
            corner
              .set(
                x * Math.cos(a) + (radius + z) * Math.sin(a),
                end ? 2.53 : y,
                (radius + z) * Math.cos(a) - x * Math.sin(a),
              )
              .applyMatrix4(camera.matrixWorldInverse);
            const scale = -1 / corner.z;
            left = Math.min(left, corner.x * scale);
            right = Math.max(right, corner.x * scale);
            bottom = Math.min(bottom, corner.y * scale);
            top = Math.max(top, corner.y * scale);
          }
    }
    const span = Math.max((right - left) / camera.aspect, top - bottom) * (1.18 - 0.052 * close);
    camera.fov = (Math.atan(span / 2) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = (right + left) / (span * camera.aspect);
    camera.projectionMatrix.elements[9] = (top + bottom) / span + 0.045;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function step(t, dt, input) {
    const phase = t * beat;
    const age = t - whistle;
    const aspect = camera.aspect,
      vertical = clamp((1.36 - aspect) * 1.32);
    const sweep = 0.5 + 0.5 * Math.sin(phase - 0.58);
    const autoAngle = 0.013 + 0.929 * sweep + (0.44 - 0.295 * sweep) * vertical;
    const autoHeight = 0.177 + 0.098 * Math.sin(phase * 2 + 0.48) + vertical * (0.164 + 0.212 * sweep);
    const follow = dt ? 1 - Math.exp(-dt * 6.2) : 1;
    const controlled = drag?.moved && (input.down || t < manualUntil);
    if (!controlled && !input.down) drag = null;
    const angle = controlled ? drag.angle : autoAngle;
    const height = controlled ? drag.height : autoHeight;
    yaw = (yaw ?? angle) + (angle - (yaw ?? angle)) * follow;
    tilt = (tilt ?? height) + (height - (tilt ?? height)) * follow;
    // The tight end of the pan lands on the driver. On taller frames the
    // trailers recede along the track, keeping the engine in the foreground.
    const close = ease((yaw - 0.2) / 1.19);
    const focus = phase - ((2.02 - 1.42 * close) * (1 - 0.29 * vertical)) / radius;
    const bearing = focus + yaw;
    const distance = 11.6 - 2.76 * close;

    target.set(radius * Math.sin(focus), 1.87 + vertical * 0.14, radius * Math.cos(focus));
    camera.position
      .set(Math.sin(bearing) * Math.cos(tilt), Math.sin(tilt), Math.cos(bearing) * Math.cos(tilt))
      .multiplyScalar(distance)
      .add(target);
    camera.lookAt(target);
    sky.position.copy(camera.position);
    frameTrain(phase, close);
    key.position.set(Math.sin(phase - 0.6), 1.26, Math.cos(phase - 0.6));
    rim.position.set(Math.sin(phase + 2.55), 0.83, Math.cos(phase + 2.55));
    for (let i = 0; i < cars.length; i++) {
      const { root, body, wheels, wheel } = cars[i];
      const a = phase - offsets[i] / radius;
      onTrack(root, a);
      const rotation = -(a * radius) / wheel;
      for (const wheel of wheels) wheel.rotation.z = rotation;
      body.position.y = 0.133 + 0.013 * Math.sin(2 * rotation);
      body.rotation.x = 0.027 * Math.cos(rotation + 0.18);
      const doll = cast[i];
      const wave = Math.max(bump(age - i * 0.18, 0.55, 0.56), bump(mod(t - 1.7 * i, 8), 1.72, 1.04));
      const side = clamp(bearing - a, -0.56, 1.39);
      const glance = clamp(Math.sin(phase * 3 + i * 1.1) * 0.52 + side * 0.4 + 0.24 * (1 - wave), -1, 1);
      const action = {
        wave,
        hand: i === 1 ? -1 : 1,
        wiggle: 0.35 * Math.sin(21 * t),
        smile: wave,
        flare: 0.33 * wave,
        lift: wave * 0.16,
        squeeze: 0.05 * Math.sin(rotation),
        tilt: 0.05 * Math.cos(phase * 7 + i),
      };
      doll.pose(t, dt, glance, tilt + 0.23 * Math.cos(phase * 4 + i), 0, i * 1.34, side, action);
      doll.group.rotation.y = side * 0.75 + 0.23;
      doll.head.rotation.x -= 0.4 * tilt;
      doll.fur.uniforms.breeze.value.y -= 0.53;
    }
    animateWeather(t, phase, age);
  }
  function pan(dx, dy, t) {
    drag = {
      angle: clamp((drag?.angle ?? yaw) + dx * 0.17, -0.37, 1.48),
      height: clamp((drag?.height ?? tilt) - dy * 0.082, 0.04, 0.62),
      moved: true,
    };
    manualUntil = t + 2;
  }
  return { ...finish(recast, step, pointer), pan };
}
