import * as T from 'three';
import { materials } from './cloth.js';
import { build } from './doll.js';
import { pattern } from './patterns.js';
import { clamp, duet, ripple, tau } from './movement.js';
import { makeRng } from '../rng.js';
import { beat } from '../stories/paper.js';

// A matte field of moss, seen between the tufts around the edge of the clearing.
function felt() {
  const cn = document.createElement('canvas');
  cn.width = cn.height = 512;
  const c = cn.getContext('2d'),
    rng = makeRng(77);
  c.fillStyle = '#254143';
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 32000; i++) {
    const x = rng.r(0, 512),
      y = rng.r(0, 512);
    c.strokeStyle = rng.pick(['#090f2344', '#9bc68f24', '#9d84671a', '#0d172883']);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rng.r(-3, 4), y + rng.r(2, 7));
    c.stroke();
  }
  const map = new T.CanvasTexture(cn);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(18, 18);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function halo() {
  const cn = document.createElement('canvas');
  cn.width = cn.height = 128;
  const c = cn.getContext('2d'),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [offset, v] of [
    [0, 1],
    [0.12, 0.73],
    [0.4, 0.22],
    [0.72, 0.05],
    [1, 0],
  ])
    g.addColorStop(offset, 'rgba(255,255,255,' + v + ')');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(cn);
}

function lightBug(scene, map) {
  const light = new T.PointLight('#ffbc4c', 10, 7, 1.8);
  const fly = new T.Group();
  scene.add(fly, light);
  const sphere = new T.SphereGeometry(1, 14, 9);
  function bead(color, x, y, z, w, h, d) {
    const m = new T.Mesh(sphere, new T.MeshBasicMaterial({ color, toneMapped: false }));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    fly.add(m);
    return m;
  }
  function glow(size, color) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    fly.add(s);
    s.scale.set(size, size, 1);
    return s;
  }
  bead('#ffffcd', 0, 0, 0, 0.105, 0.148, 0.096);
  bead('#56251c', 0, 0.139, 0.009, 0.076, 0.065, 0.077);
  const wings = [-1, 1].map((s) => bead('#fff0b2', s * 0.14, 0.16, 0, 0.139, 0.054, 0.041));
  glow(0.65, '#ffe184');
  const bloom = glow(2.36, '#ff9126');
  const dust = Array.from({ length: 38 }, () => glow(0.13, '#ffbe3e'));
  dust.forEach((p) => scene.add(p));
  const history = dust.map(() => new T.Vector3());
  return {
    fly,
    update(t, dt, x, y, z, burst) {
      const radius = 1 + 0.09 * Math.sin(16 * t) + burst * 0.37;
      const pos = fly.position;
      if (!dt) pos.set(x, y, z);
      fly.rotation.z = clamp((pos.x - x) * 0.78, -0.9, 0.9);
      pos.lerp(light.position.set(x, y, z), 1 - Math.exp(-dt * 12));
      light.position.copy(pos);
      light.intensity = 10 * radius + burst * 11;
      bloom.scale.setScalar(2.18 * radius);
      wings.forEach((wing, i) => {
        const s = i * 2 - 1;
        const a = 0.54 + 0.76 * Math.sin(t * 35);
        wing.rotation.z = s * a;
        wing.position.set(s * (0.055 + 0.12 * Math.cos(a)), 0.154 + 0.12 * Math.sin(a), 0);
      });
      for (let i = 0; i < dust.length; i++) {
        const p = dust[i],
          q = i / dust.length;
        const target = i ? history[i - 1] : pos;
        history[i].lerp(target, dt ? 1 - Math.exp(-dt * 38) : 1);
        const side = q * (0.23 + burst);
        p.position.copy(history[i]);
        p.position.x += side * Math.sin(58 * i + 7 * t);
        p.position.y += side * Math.cos(21 * i + 6 * t) - q * q * 0.43;
        p.scale.setScalar(0.05 + 0.18 * (0.5 + 0.5 * Math.cos(i * 15 + t * 11)));
        p.material.opacity = (1 - q) * 0.94;
      }
    },
  };
}

// Place each root on the same ground plane as the boots. Keeping the moss
// instanced lets the camera look through hundreds of separate wool blades.
function border(scene) {
  const grass = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 5),
    new T.MeshStandardMaterial({ roughness: 1 }),
    3200,
  );
  grass.frustumCulled = false;
  scene.add(grass);
  return (width, height, sin) => {
    let n = 0;
    const blade = new T.Object3D(),
      r = makeRng(156);
    for (let i = 0; i < 440; i++) {
      const x = r.r(-0.52, 0.52),
        y = r.r(-0.54, 0.54);
      const edge = Math.max(Math.abs(x) * 2, Math.abs(y) * 2);
      const h = edge > 0.88 || y > 0.33 ? r.r(0.2, 0.6) : r.r(0.014, 0.04);
      for (let b = 0; b < 6; b++) {
        const a = r.r(-0.95, 0.95),
          len = h * r.r(0.26, 0.64);
        blade.rotation.set(r.r(-0.36, 0.36), 0, a);
        blade.scale.set(0.005 + 0.19 * len, len, 0.003 + len * 0.19);
        blade.position.set(x * width - len * Math.sin(a), len * Math.cos(a) * 0.83, (-y * height) / sin);
        blade.updateMatrix();
        grass.setMatrixAt(n, blade.matrix);
        grass.setColorAt(
          n++,
          new T.Color(r.pick(['#294441', '#3a6251', '#243f3d', '#365056', '#698461', '#b29348'])),
        );
        if (b === 0 && h > 0.27 && r.chance(0.38)) {
          blade.position.x -= len * Math.sin(a);
          blade.position.y += len * Math.cos(a);
          blade.scale.setScalar(0.05);
          blade.updateMatrix();
          grass.setMatrixAt(n, blade.matrix);
          grass.setColorAt(n++, new T.Color(r.pick(['#ff9352', '#ffc059', '#ff8170'])).multiplyScalar(1.7));
        }
      }
    }
    grass.count = n;
    grass.instanceMatrix.needsUpdate = grass.instanceColor.needsUpdate = true;
  };
}

export function create(canvas, seed, capture) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: capture });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.97;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const scene = new T.Scene(),
    mats = materials(),
    map = halo(),
    plane = new T.PlaneGeometry(1, 1);
  const ground = new T.Mesh(plane, new T.MeshStandardMaterial({ map: felt(), roughness: 1 }));
  ground.scale.setScalar(90);
  ground.rotation.x = -Math.PI / 2;
  const rim = new T.DirectionalLight('#7dc6fc', 2.45),
    key = new T.DirectionalLight('#ffddc3', 2.17);
  // A soft falloff around the clearing, including the foreground leaves.
  const vignette = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      vertexShader: `varying vec2 point;
      void main(){point=position.xy;gl_Position=vec4(position.xy*2.,0.,1.);}`,
      fragmentShader: `varying vec2 point;
      void main(){gl_FragColor=vec4(.019,.032,.076,.78*smoothstep(.259,.677,length(point)));}`,
      depthTest: false,
      depthWrite: false,
      transparent: true,
    }),
  );
  vignette.frustumCulled = false;
  vignette.renderOrder = 10;
  scene.add(vignette);

  rim.position.set(1, 2, -3);
  key.position.set(-4, 5, 6);
  const pool = new T.PointLight('#76ccd5', 58, 14);
  pool.position.set(-2, 5, -2);
  scene.add(ground, rim, key, pool, new T.HemisphereLight('#a9b5eb', '#895447', 1.17));
  const plant = border(scene);
  const bug = lightBug(scene, map);
  const rng = makeRng(seed);
  const motes = Array.from({ length: 54 }, () => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color: rng.pick(['#f8cb6a', '#ffe891', '#91c5cd']),
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        toneMapped: false,
      }),
    );
    scene.add(s);
    s.scale.setScalar(rng.r(0.038, 0.2));
    return { s, x: rng.r(-0.5, 0.5), y: rng.r(-0.5, 0.5), phase: rng.r(0, tau) };
  });
  const lamp = new T.Vector3();
  const cast = [];
  const troupe = ['bunny', 'monster', 'cat', 'bear', 'alien'];
  function recast(seed) {
    signal = null;
    for (const { doll, shadow } of cast) {
      scene.remove(doll.group, shadow);
      doll.group.traverse((o) => o.geometry?.dispose());
      shadow.material.dispose();
    }
    const rng = makeRng(seed);
    cast.length = 0;
    for (const [i, id] of troupe.entries()) {
      const model = pattern(id, seed === 7 ? undefined : rng.ri(1, 1e9));
      const r = model.rolls;
      r.body = [0, 3, 1, 2, 4][i];
      r.fur = seed === 7 ? [1, 2, 2, 3, 1][i] : rng.ri(1, 3);
      const doll = build(model, mats, true, 'medium');
      const shadow = new T.Mesh(
        plane,
        new T.MeshBasicMaterial({
          map,
          color: '#05040d',
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      shadow.rotation.x = -Math.PI / 2;
      scene.add(doll.group, shadow);
      cast.push({
        doll,
        shadow,
        phase: i * 2.39,
        scale: [0.85, 0.94, 0.85, 0.85, 0.73][i],
        vx: 0,
        gait: 0,
        walk: 0,
        gazeX: 0,
        gazeY: 0,
      });
    }
  }
  let w, h, sin, cos, signal, rows;
  function resize() {
    renderer.setSize(canvas.width, canvas.height, false);
    const aspect = canvas.width / canvas.height;
    const wide = aspect > 1.5,
      tall = aspect < 0.69;
    w = wide ? Math.max(14.55, 5.9 * aspect) : tall ? 6.92 : Math.max(8.82, 7 * aspect);
    h = w / aspect;
    sin = wide ? 0.32 : tall ? 0.52 : 0.43;
    cos = Math.sqrt(1 - sin * sin);
    camera.position.set(0, 30 * sin, 30 * cos);
    camera.lookAt(0, 0, 0);
    Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    plant(w, h, sin);
    rows = wide
      ? [[0, 3, 1, 4, 2]]
      : tall
        ? [[0, 2], [1], [3, 4]]
        : [
            [0, 1, 2],
            [3, 4],
          ];
    const floors = wide ? [0.72] : tall ? [0.33, 0.595, 0.86] : [0.466, 0.81];
    rows.forEach((row, j) =>
      row.forEach((index, i) => {
        const a = cast[index];
        const spacing = Math.min(w / (row.length + 0.26), 3.12);
        const home = (i - (row.length - 1) / 2) * spacing;
        const floor = (floors[j] - 0.5) * h + Math.cos(index * 2) * 0.17;
        Object.assign(a, { home, x: home, z: floor / sin, vx: 0, floor, row, seat: i });
        a.doll.group.scale.setScalar(a.scale);
      }),
    );
  }
  recast(seed);
  resize();
  function pointer(kind, input, time) {
    if (kind === 'start') signal = { time, x: (input.x - 0.5) * w, y: (0.5 - input.y) * h };
  }
  function step(t, dt, input) {
    const phase = t * beat;
    const lightX = (input.manual ? input.x - 0.5 : 0.363 * Math.sin(phase * 2)) * w;
    const orbit =
      rows.length === 1 ? 0.183 + 0.187 * Math.sin(phase * 3 + 0.4) : 0.049 + 0.3 * Math.sin(phase * 3 + 0.4);
    const lightY = (input.manual ? 0.5 - input.y : orbit + 0.045 * Math.cos(phase * 5)) * h;
    const autoTime = (t + 3) % 8;
    const age = signal ? t - signal.time : input.manual ? Infinity : autoTime;
    const burst = Math.exp(-5 * age);
    const high = 2.89 + 0.14 * Math.sin(4 * t);
    bug.update(t, dt, lightX, high, (cos * high - lightY) / sin, burst);
    if (signal && age > 3) signal = null;
    const pos = bug.fly.position;
    lamp.copy(pos).applyMatrix4(camera.matrixWorldInverse);
    const sy = cos * pos.y - sin * pos.z;
    for (const { s, x, y, phase: p } of motes) {
      s.position.set(
        x * w + 0.23 * Math.cos(phase + p),
        1,
        (cos - y * h - 0.32 * Math.sin(phase * 2 + p)) / sin,
      );
      s.material.opacity = 0.35 + 0.33 * Math.sin(phase * 5 + 5 * p);
    }
    for (const a of cast) {
      const life = a.doll.a.life;
      const distance = pos.x - a.home;
      const interest = life.nature === 'shy' ? -0.51 : life.nature === 'grumpy' ? 0.21 : 1;
      const goal =
        a.home + interest * clamp(distance * 0.34, -0.81, 0.81) + 0.24 * Math.sin(phase * 3 + a.phase);
      a.previous = a.x;
      a.vx += ((goal - a.x) * 23 - 7 * a.vx) * dt;
      a.x += a.vx * dt;
      const limit = w * 0.5 - 1.42 * a.scale;
      a.x = clamp(a.x, -limit, limit);
      a.nudge = 0;
    }
    for (const row of rows) {
      for (let i = 1; i < row.length; i++) {
        const left = cast[row[i - 1]],
          right = cast[row[i]];
        const overlap = Math.max(0, 1.29 * (left.scale + right.scale) - (right.x - left.x));
        left.x -= overlap * 0.5;
        right.x += overlap * 0.5;
        left.nudge += overlap;
        right.nudge -= overlap;
      }
    }
    for (const a of cast) {
      const { doll, scale, x, z, floor, shadow, row, seat } = a;
      const {
        group,
        a: { life },
      } = doll;
      const dx = pos.x - x,
        dy = sy + floor - cos * scale * doll.bounds.cy;
      const near = clamp(1 - Math.hypot(dx, dy) / 3.45);
      const pair = duet(life, t, seat, row.length);
      const echo = ripple(life, age, (x - (signal?.x ?? 0)) / 1.42, (-floor - (signal?.y ?? 0)) / 1.4);
      const action = echo.hand ? echo : pair;
      const attention = (pair.attention || 0) * (1 - near) * (input.manual ? 0 : 0.74);
      const focus = 1 / Math.max(1.1, Math.hypot(dx, dy));
      const follow = dt ? 1 - Math.exp(-dt * 8 * life.profile.attention) : 1;
      a.gazeX += (dx * focus * (1 - attention) + (pair.x || 0) * attention - a.gazeX) * follow;
      a.gazeY += (dy * focus * (1 - attention) - a.gazeY) * follow;
      const travel = x - a.previous;
      a.gait += Math.abs(travel) / (0.784 * scale);
      a.walk += (clamp(travel / Math.max(0.0001, dt * 0.57), -1, 1) - a.walk) * follow;
      action.walk = a.walk;
      action.gait = a.gait;
      action.tilt = (action.tilt || 0) + clamp(a.nudge * 1.6, -0.19, 0.19);
      action.lamp = [lamp.x, lamp.y, lamp.z, 3.8];
      if (!echo.hand && near > 0.39) {
        action.hand = dx < 0 ? -1 : 1;
        action.wave = (near - 0.39) * 1.6;
        action.wiggle = 0.21 * Math.sin(t * 16);
      }
      group.position.set(x, 0, z);
      group.rotation.y = 0.23 * a.gazeX + 0.11 * a.walk;
      doll.pose(t, dt, a.gazeX, a.gazeY, near, a.phase, group.rotation.y, action);
      doll.head.rotation.x -= 0.48 * sin;
      shadow.position.set(x - 0.12 * clamp(dx, -1, 1), 0.012, z);
      shadow.scale.set(4.5 * scale, 2.77 * scale, 1);
      shadow.material.opacity = 0.98 - 0.91 * doll.puppet.position.y;
    }
  }
  return {
    step,
    pointer,
    resize,
    recast,
    cast,
    paint: () => renderer.render(scene, camera),
    dispose() {
      const shapes = new Set(),
        surfaces = new Set(Object.values(mats).flat());
      scene.traverse((o) => {
        if (o.geometry && !o.isSprite) shapes.add(o.geometry);
        if (o.material) surfaces.add(o.material);
        if (o.isInstancedMesh) o.dispose();
      });
      for (const geometry of shapes) geometry.dispose();
      for (const texture of new Set([...surfaces].map((m) => m.map))) texture?.dispose();
      for (const material of surfaces) material.dispose();
      renderer.dispose();
    },
  };
}
