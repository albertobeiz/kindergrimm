import * as T from 'three';
import { joint, power, skin, tint, workshop } from './cloth.js';
import { foot, clamp, tau } from './movement.js';
import { grow } from './fur.js';
import { design } from './patterns.js';
import { face, sockets } from './face.js';
import { silhouette, ornaments } from './details.js';
import { makeRng } from '../../rng.js';

const brass = '#e3ad53',
  dark = '#36202a',
  linen = '#e0c49c';

function skull(w, head, p, eyes) {
  const { h, e, d, taper } = p;
  // The face and its stitches are evaluated on the same form as the cloth.
  const bulge = (x, y, z) =>
    1 +
    0.009 * Math.sin(x * 7 + y * 6 + z * 2) +
    0.006 * Math.sin(y * 12 - x * 6 + z * 4) +
    0.003 * Math.cos(x * 21 + z * 17 + y * 12);
  const surface = (u, v) => {
    const y = power(Math.sin(v), e),
      r = power(Math.cos(v), e);
    const x = r * power(Math.sin(u), e) * (1 - y * taper),
      z = d * r * power(Math.cos(u), e);
    const f = bulge(x, y, z);
    return [x * f, y * h * f, z * f];
  };
  const front = (x, y) => {
    const v = y / h;
    const z =
      d * Math.max(0, 1 - Math.abs(x / (1 - taper * v)) ** (2 / e) - Math.abs(v) ** (2 / e)) ** (e / 2);
    return z * bulge(x, v, z);
  };
  const shade = (x, y, z) => {
    let f = 0.91 + 0.115 * y + 0.054 * Math.sin(x * 14 + y * 5) * Math.cos(6 * y + z * 8);
    if (z > 0) {
      for (const eye of eyes) {
        const dist = Math.hypot(x - eye.x, y - eye.y) / eye.r;
        f *= 1 - 0.8 * Math.exp(-4.4 * Math.max(0, dist - 0.83) ** 2);
      }
    }
    return f;
  };
  const geo = skin(surface, w.small ? 32 : 104, w.small ? 21 : 72);
  w.add(head, geo, p.base, p.finish, {
    density: p.fur ? 2200 : 16400,
    length: 0.044,
    repeat: [3, 1.42],
    shade,
  });

  // A whip stitch travels over the forehead and down the back.
  const seam = (v, off = 0) => surface(0.66 + 0.061 * Math.cos(v * 5) + off, v);
  const path = Array.from({ length: 42 }, (_, i) => seam(0.44 + (3.33 * i) / 41));
  w.thread(head, path, 0.012, tint(p.base, -0.65));
  if (!w.small) {
    for (let i = 0; i < 34; i++) {
      const v = 0.46 + i * 0.091;
      const offset = 0.041 / Math.max(0.24, Math.abs(Math.cos(v)));
      const a = seam(v - 0.016, -offset),
        b = seam(v + 0.017, offset);
      w.thread(head, [a, seam(v).map((x) => x * 1.024), b], 0.0098, linen);
    }
    // A cloth repair on the reverse rewards turning a character around.
    const patch = joint(head, -0.204, 0.085, -d + 0.018);
    patch.rotation.y = Math.PI + 0.2;
    patch.rotation.z = 0.318;
    w.bead(patch, [0, 0, 0], [0.274, 0.208, 0.068], p.trim, 1);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 2 * Math.PI;
      const at = (r) => [r * 0.265 * Math.cos(a), r * 0.204 * Math.sin(a), 0.04 - (r - 0.82) * 0.15];
      w.thread(patch, [at(0.8), at(0.98), at(1.13)], 0.01, linen);
    }
  }
  return { front, geo };
}

function stance(w, group, head, p, cy) {
  const { bead, thread: cord, small } = w;
  const arms = [],
    feet = [];
  const coat = p.stance === 'coat',
    ball = p.stance === 'ball';
  const base = tint(p.base, -0.25);
  if (coat) {
    bead(group, [0, 0.714, 0], [0.532, 0.55, 0.452], p.trim, 1, { density: 1800 });
    for (let j = 0; j < 2; j++)
      bead(group, [0, 0.49 + 0.217 * j, 0.438], [0.054, 0.058, 0.032], brass, 'metal');
  }
  if (!ball)
    for (const s of [-1, 1]) {
      const x = (coat ? 0.236 : 0.34) * s;
      const shoe = joint(group, x, 0.139, 0.039);
      shoe.rotation.y = s * 0.187;
      bead(shoe, [0, 0, 0.027], [0.188, 0.145, 0.257], dark, 0, { density: 0 });
      bead(shoe, [0, 0.08, -0.04], [0.151, 0.131, 0.15], dark, 0);
      bead(shoe, [0, -0.074, 0.039], [0.189, 0.068, 0.258], '#2a1921', 'thread');
      if (!small)
        cord(
          shoe,
          [
            [-0.081, 0.105, 0.168],
            [0, 0.124, 0.18],
            [0.081, 0.105, 0.168],
          ],
          0.013,
          linen,
        );
      const leg = joint(group, x, 0.53, 0);
      feet.push({ s, x, shoe, leg });
      bead(leg, [0, -0.182, 0], [0.095, 0.257, 0.112], base, p.finish, { density: 240 });
      for (let i = 0; i < 2; i++)
        bead(leg, [0, -0.277 + i * 0.089, 0], [0.102, 0.037, 0.119], i ? linen : p.trim, 1);
      const arm = joint(coat ? group : head, s * (coat ? 0.416 : 0.818), coat ? 0.924 : -0.236 * p.h, 0.019);
      const angle = s * (coat ? 0.407 : 0.52);
      arm.rotation.z = angle;
      bead(arm, [0, -0.204, 0], [0.117, 0.344, 0.152], coat ? p.trim : p.base, p.finish, {
        density: 720,
        length: 0.028,
      });
      bead(arm, [0, -0.448, 0.016], [0.132, 0.152, 0.153], base, 0, { density: 410 });
      bead(arm, [0, -0.313, 0.003], [0.138, 0.061, 0.16], coat ? p.base : p.trim, 1);
      arms.push({ arm, angle, s });
    }
  let tail;
  if (['bunny', 'bear', 'cat'].includes(p.id)) {
    if (p.id === 'cat') {
      tail = joint(head);
      cord(
        tail,
        [
          [0, -0.42, -0.57],
          [0.71, -0.41, -0.797],
          [1.046, 0.043, -0.79],
          [1.18, 0.19, -0.784],
        ],
        0.1,
        p.base,
        0,
      );
      bead(tail, [1.19, 0.2, -0.774], [0.124, 0.127, 0.121], p.lining, 0, { density: 530 });
    } else
      bead(head, [0, -0.471, -0.702], [0.255, 0.256, 0.269], p.id === 'bunny' ? linen : p.base, 3, {
        density: 1900,
      });
  }
  let end;
  if (p.extras === 0 || coat) {
    const mount = coat ? group : head;
    const y = coat ? cy - p.h + 0.026 : -p.h * (ball ? 0.653 : 0.726);
    const rx = coat ? 0.61 : 0.815,
      rz = coat ? 0.54 : 0.688;
    for (const layer of [-0.35, 0.35]) {
      const geo = new T.TorusGeometry(1, 0.182, small ? 7 : 14, small ? 24 : 54);
      geo.rotateX(Math.PI / 2);
      geo.scale(rx, 0.77, rz);
      geo.rotateZ(0.082);
      geo.translate(0, y + 0.151 * layer, 0);
      w.add(mount, geo, tint(p.trim, layer * 0.21 - 0.098), 1, {
        density: 1200,
        length: 0.021,
        repeat: [3, 0.62],
      });
    }
    end = joint(mount, -rx * 0.52, y, rz * 0.88 + 0.045);
    end.rotation.z = -0.42;
    const len = coat ? 0.458 : ball ? 0.15 : 0.414;
    const geo = skin(
      (u, v) => {
        const t = 0.5 + 0.5 * power(Math.sin(v), 0.32);
        const r = power(Math.cos(v), 0.32);
        return [
          r * 0.146 * power(Math.sin(u), 0.42),
          -t * len,
          0.054 * power(Math.cos(u), 0.52) * r + 0.075 * Math.sin(t * 2),
        ];
      },
      small ? 12 : 25,
      18,
    );
    w.add(end, geo, p.trim, 1, { density: 390, length: 0.022, repeat: [0.62, 0.45] });
    for (let i = 0; i < 2; i++) {
      const y = -len + 0.087 + i * 0.047;
      cord(
        end,
        [
          [-0.134, y, 0.096],
          [0, y, 0.131],
          [0.134, y, 0.096],
        ],
        0.011,
        linen,
      );
    }
    for (let j = -3; j <= 3; j++)
      cord(
        end,
        [
          [0.036 * j, -len + 0.01, 0.066],
          [j * 0.04, -len - 0.066, 0.066],
          [j * 0.046, -len - 0.105 + 0.02 * Math.sin(3 * j), 0.051],
        ],
        0.012,
        p.trim,
      );
    bead(end, [0, 0.031, 0], [0.23, 0.177, 0.167], p.trim, 1, { density: 600 });
    bead(end, [0, 0.032, 0.162], [0.06, 0.062, 0.032], brass, 'metal');
  }
  function move(life, t, action) {
    const { wave = 0, hand = 1, both = false, wiggle = 0, gait = 0, walk = 0, flare = 0 } = action;
    const stride = Math.sin(tau * gait) * walk;
    for (const { shoe, leg, x, s } of feet) {
      const { offset, lift } = foot(gait, s, walk);
      shoe.position.set(x + offset, 0.139 + lift, 0.039);
      shoe.rotation.z = -lift * 1.17 * Math.sign(walk);
      leg.rotation.z = Math.atan2(offset, 0.39 - lift);
      leg.scale.y = Math.hypot(offset, 0.39 - lift) / 0.39;
    }
    if (tail) tail.rotation.z = 0.162 * Math.sin(2.9 * t) + 0.47 * life.drag + 0.2 * flare;
    if (end) {
      end.rotation.z = -0.41 + life.drag * 0.9 + 0.069 * Math.sin(2 * t) - 0.21 * stride;
      end.rotation.x = -0.19 * flare - 0.4 * life.swing;
    }
    for (const { arm, angle, s } of arms) {
      const reach = both || s === hand ? wave : 0.08 * wave;
      arm.rotation.z =
        angle +
        life.swing * 0.42 +
        s *
          (0.067 * Math.sin(t * 1.7) +
            0.4 * life.pupil +
            0.13 * flare +
            reach * (1.84 + wiggle) +
            stride * 0.38);
      arm.rotation.x = -reach * 0.53 + s * stride * 0.41;
    }
  }
  return { move, feet };
}

export function build(model, mats, small = false, furDetail = small ? 'low' : 'high') {
  const p = design(model);
  const life = Life.create(Object.keys(Life.profiles)[p.nature]);
  const w = workshop(mats, small, p.rolls.body + 37, p.finish);
  const group = new T.Group();
  const cy = p.h + { feet: 0.419, coat: 1.027, ball: 0 }[p.stance];
  const puppet = joint(group);
  const head = joint(puppet, 0, cy, 0);
  const eyes = sockets(p);
  const { front, geo } = skull(w, head, p, eyes);
  const express = face(w, head, p, front, eyes);
  const ears = silhouette(w, head, p, front);
  const adorn = ornaments(w, head, p, front, eyes);
  const body = stance(w, puppet, head, p, cy);
  w.finishModel();
  const box = new T.Box3().setFromObject(group, true);
  // A stray thread or a loose scarf end should never lift a shoe.
  const feet = p.stance === 'ball' ? 0 : p.stance === 'coat' ? 0.236 : 0.34;
  // Crowded scenes can wait until a doll actually fills the camera before
  // allocating its instanced fibres. Keep the footprint stable through zooms.
  const deferred = furDetail === 'deferred';
  let fur = p.fur && !deferred ? grow(head, geo, p, eyes, furDetail) : null;
  function showFur(visible) {
    if (!p.fur || !deferred) return;
    if (visible && !fur) fur = grow(head, geo, p, eyes, 'medium');
    if (!visible && fur) {
      fur.mesh.removeFromParent();
      fur.mesh.geometry.dispose();
      fur = null;
    }
  }
  const length = fur?.length ?? 0;
  const bounds = {
    w: Math.max(box.max.x - box.min.x, 2.1 + length * 2),
    h: Math.max(box.max.y, cy + p.h + length),
    feet,
    cy,
  };
  const delay = makeRng(p.rolls.eyes + 73).r(0.83, 2.96);
  function pose(t, dt, x, y, near, phase, turn = 0, action = {}) {
    const { lift = 0, squeeze = 0, tilt = 0, flare = 0, walk = 0, gait = 0 } = action;
    const shy = life.nature === 'skittish' || life.nature === 'shy';
    const alarm = clamp((shy ? near : 0) + flare * 0.58);
    const stride = Math.sin(gait * tau) * walk;
    const compression = clamp(squeeze + 0.034 * Math.cos(gait * tau * 2) * Math.abs(walk), -0.1, 0.21);
    puppet.position.y = lift;
    puppet.scale.set(1 + 0.47 * compression, 1 - compression, 1 + 0.47 * compression);
    Life.act(life, t, dt, phase, x, alarm, near, null, turn * 0.34 + tilt + stride * 0.16 + flare * 0.27);
    life.smile = Math.max(life.smile, action.smile ?? 0);
    const cycle = (t + phase * 0.11 + delay) % (delay + 1.79);
    const blink = Math.max(
      life.blink,
      action.blink ?? 0,
      Math.max(0, 1 - ((cycle - 0.136) / 0.112) ** 2) ** 2,
    );
    head.rotation.set(
      (-y * 0.189 + life.nod * 0.57 + compression * 0.42) * (feet ? 1 : 0.42),
      x * 0.29,
      (life.tilt - 0.055 * x + tilt - stride * 0.111) * (feet ? 1 : 0.58),
    );
    head.position.y = cy + life.nod * (feet ? 0.44 : 0);
    head.position.x = x * (p.stance === 'coat' ? 0.065 : 0.024) - tilt * 0.23 + stride * 0.041;
    if (fur) {
      const { breeze, brush, lamp } = fur.uniforms;
      breeze.value.set(
        t + phase,
        -life.swing * 2 - life.drag - stride * 0.48,
        life.nod * 0.9 + compression * 0.82,
        flare * 0.66,
      );
      if (action.brush) brush.value.set(...action.brush);
      else brush.value.z = 0;
      if (action.lamp) lamp.value.set(...action.lamp);
      else lamp.value.w = 0;
    }
    express(life, x, y, blink, alarm);
    ears(t + phase, life, alarm);
    adorn(life);
    body.move(life, t + phase, action);
  }
  return { group, head, bounds, pose, get fur() { return fur; }, showFur, feet: body.feet, puppet, a: { life } };
}
