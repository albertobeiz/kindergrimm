import * as T from 'three';
import { materials, workshop } from './cloth.js';
import { build } from './doll.js';
import { pattern } from './patterns.js';
import { makeRng } from '../rng.js';
import { tau } from './movement.js';

export const halfPi = Math.PI / 2;
export const gold = '#e59b3c',
  ivory = '#ffe1a3',
  ink = '#282235',
  crimson = '#b52824',
  teal = '#146570';
export const mod = (a, n) => a - n * Math.floor(a / n);

// Round the edges of a painted wooden block without smoothing the flat faces.
function carved(w, h, d, r) {
  const g = new T.BoxGeometry(w, h, d, 4, 4, 4);
  const { position: p, normal: n } = g.attributes;
  const core = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r),
    low = core.clone().negate(),
    point = new T.Vector3(),
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i);
    v.copy(point).clamp(low, core);
    point.sub(v).normalize();
    n.setXYZ(i, point.x, point.y, point.z);
    v.addScaledVector(point, r);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

export function star(radius, depth) {
  const path = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10,
      r = i % 2 ? 0.46 * radius : radius;
    const x = Math.sin(a) * r,
      y = Math.cos(a) * r;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return new T.ExtrudeGeometry(path, {
    depth,
    bevelThickness: depth * 0.22,
    bevelSize: depth * 0.25,
    bevelSegments: 2,
  }).translate(0, 0, -depth / 2);
}

export function props(mats) {
  const w = workshop(mats, true, 411, 0);
  // Batch all painted props by their moving parent. Lamps bypass tone mapping.
  const bulb = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  mats.bulb = bulb;
  function put(parent, geo, x, y, z, color, kind = 'thread', rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)));
    geo.translate(x, y, z);
    w.add(parent, geo, color, kind);
  }
  function block(parent, x, y, z, a, b, c, color, round = 0, rz = 0, kind) {
    const g = round
      ? carved(a, b, c, Math.min(round, a * 0.49, b * 0.49, c * 0.49))
      : new T.BoxGeometry(a, b, c);
    put(parent, g, x, y, z, color, kind, 0, 0, rz);
  }
  function drum(parent, x, y, z, top, bottom, h, color, axis = 'y', kind, segments = 32) {
    const g = new T.CylinderGeometry(top, bottom, h, segments);
    put(parent, g, x, y, z, color, kind, axis === 'z' ? halfPi : 0, 0, axis === 'x' ? -halfPi : 0);
  }
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 128;
  const ctx = stamp.getContext('2d'),
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [
    [0, 1],
    [0.18, 0.8],
    [0.45, 0.31],
    [0.73, 0.064],
    [1, 0],
  ])
    gradient.addColorStop(t, 'rgba(255,255,255,' + a + ')');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(stamp),
    plane = new T.PlaneGeometry(1, 1);
  function glow(parent, x, y, z, color, size, opacity = 0.55) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color,
        blending: T.AdditiveBlending,
        opacity,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    parent.add(sprite);
    return sprite;
  }
  function shade(parent, x, y, z, width, depth, opacity = 0.78) {
    const shadow = new T.Mesh(
      plane,
      new T.MeshBasicMaterial({
        map,
        color: '#160f21',
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    shadow.position.set(x, y, z);
    shadow.rotation.x = -halfPi;
    shadow.scale.set(width, depth, 1);
    parent.add(shadow);
    return shadow;
  }
  return { put, block, drum, bead: w.bead, thread: w.thread, loop: w.loop, glow, shade, bake: w.finishModel };
}

export function theatre(canvas, capture) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: capture });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.08, 120);
  const mats = materials(), kit = props(mats);
  const plane = new T.PlaneGeometry(1, 1);
  // Soft lens falloff and a little paper grain, in screen space.
  const vignette = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      vertexShader: `varying vec2 point;
      void main(){point=position.xy;gl_Position=vec4(position.xy*2.,0.,1.);}`,
      fragmentShader: `varying vec2 point;
      void main(){
        float grain=fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor=vec4(.02,.015,.045,.045*grain+.54*smoothstep(.285,.74,length(point)));
      }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  vignette.frustumCulled = false;
  vignette.renderOrder = 100;
  scene.add(vignette);

  const cast = [];
  // Seats and costumes belong to the scene. The faces change with R.
  function actors(seed, seats) {
    for (const doll of cast) {
      doll.group.removeFromParent();
      doll.group.traverse((o) => o.geometry?.dispose());
    }
    cast.length = 0;
    const rng = makeRng(seed);
    for (const [parent, id, scale, fur, overrides] of seats) {
      const model = pattern(id, seed === 7 ? undefined : rng.ri(1, 1e9));
      const defaults = pattern(id).rolls;
      Object.assign(model.rolls, { body: defaults.body, fur }, seed === 7 ? overrides : null);
      const doll = build(model, mats, true, 'medium');
      doll.group.scale.setScalar(scale);
      parent.add(doll.group);
      cast.push(doll);
    }
  }

  function resize() {
    renderer.setSize(canvas.width, canvas.height, false);
    camera.aspect = canvas.width / canvas.height;
    camera.updateProjectionMatrix();
  }
  resize();
  function finish(recast, step, pointer) {
    kit.bake();
    return {
      cast,
      camera,
      resize,
      recast,
      step,
      pointer,
      paint: () => renderer.render(scene, camera),
      dispose() {
        const shapes = new Set(),
          surfaces = new Set(Object.values(mats).flat());
        scene.traverse((o) => {
          if (o.geometry && !o.isSprite) shapes.add(o.geometry);
          if (o.material) surfaces.add(o.material);
          if (o.isInstancedMesh) o.dispose();
        });
        for (const g of shapes) g.dispose();
        for (const texture of new Set([...surfaces].map((m) => m.map))) texture?.dispose();
        for (const material of surfaces) material.dispose();
        renderer.dispose();
      },
    };
  }
  return {
    scene,
    camera,
    cast,
    actors,
    ...kit,
    finish,
  };
}
