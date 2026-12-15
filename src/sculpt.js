import * as T from 'three';
import { materials } from './felt/cloth.js';
import { build } from './felt/doll.js';

function contact() {
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 128;
  const c = stamp.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#1f0e0ec8');
  g.addColorStop(0.4, '#30151561');
  g.addColorStop(1, '#39231800');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const texture = new T.CanvasTexture(stamp);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

export function create(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.z = 30;
  const mats = materials(),
    shade = contact(),
    plane = new T.PlaneGeometry(1, 1);
  const sun = new T.DirectionalLight('#fff0d6', 3.08);
  const rim = new T.DirectionalLight('#ffe3af', 3.3);
  rim.position.set(1, 2, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00033;
  scene.add(sun, sun.target, rim, new T.HemisphereLight('#fff7ed', '#cf979b', 1.04));
  const side = new T.DirectionalLight('#b7dbff', 0.91);
  side.position.set(5, 1.3, 1.3);
  scene.add(side);
  let unit;
  return {
    size(w, h, dpr) {
      unit = 8 / Math.min(w, h);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      Object.assign(camera, { left: 0, right: w * unit, top: 0, bottom: -h * unit });
      camera.updateProjectionMatrix();
      sun.target.position.set(w * unit * 0.5, -h * unit * 0.5, 0);
      sun.position.copy(sun.target.position).add(new T.Vector3(-6, 8, 6));
    },
    build(model, small) {
      const actor = build(model, mats, small);
      actor.shadows = Array.from({ length: actor.bounds.feet ? 3 : 2 }, () => new T.Mesh(plane, shade));
      scene.add(actor.group, ...actor.shadows);
      return actor;
    },
    draw(slots, t, dt, spin = 0) {
      renderer.shadowMap.enabled = slots.length === 1 && !slots[0].grid;
      for (const slot of slots) {
        const { lookX, lookY, x, y, w, h, near = 0, scale, phase, thumb } = slot;
        const { group, bounds: b, pose, shadows, feet, fur, head, puppet } = slot.actor;
        pose(t, dt, lookX, -lookY, near, phase, spin, slot.action);
        const breath = thumb ? 1 : 1 + 0.012 * Math.sin(1.9 * t + phase);
        const s = Math.min(w / b.w, h / b.h) * unit * scale;
        const baseline = -y * unit - (b.h * s) / 2;
        group.scale.set(s / Math.sqrt(breath), s * breath, s);
        group.position.set(x * unit, baseline, 0);
        group.rotation.y = spin;
        if (slot.brush && fur) {
          const tip = fur.uniforms.brush.value;
          tip.set(
            ((slot.brush.x - x) * unit) / s - head.position.x,
            (-slot.brush.y * unit - baseline) / s - head.position.y * puppet.scale.y - puppet.position.y,
            slot.brush.strength,
          );
        }
        const stamp = (index, offset, right, wide, deep) => {
          const shadow = shadows[index];
          shadow.visible = !thumb;
          shadow.position.set(x * unit + offset * s, baseline + right * s, -b.w * s);
          shadow.scale.set(wide * s, deep * s, 1);
        };
        stamp(0, 0.176, 0.038, 2.79 + puppet.position.y, 0.335 + puppet.position.y * 0.24);
        if (b.feet) {
          for (const [i, { shoe }] of feet.entries()) {
            const { x, y, z } = shoe.position;
            const size = Math.max(0, 1 - 3 * (puppet.position.y + y - 0.139));
            stamp(
              1 + i,
              Math.cos(spin) * x * puppet.scale.x + z * Math.sin(spin),
              0.015,
              0.74 * size,
              0.132 * size,
            );
          }
        } else stamp(1, 0.018, 0.024, 1.64 * Math.max(0.1, 1 - puppet.position.y * 2), 0.209);
      }
      renderer.render(scene, camera);
    },
    dispose({ group, shadows }) {
      scene.remove(group, ...shadows);
      group.traverse((o) => o.geometry?.dispose());
    },
  };
}
