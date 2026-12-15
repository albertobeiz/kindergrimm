import * as T from 'three';
import { joint } from '../felt/cloth.js';
import { interior, reception } from './diorama.js';
import { bump, clamp, ease, react } from '../felt/movement.js';
import { ink } from './room.js';
import { machinery } from './machines.js';
import { allowed, bounds, completion } from './office.js';

export function stage(canvas, sim) {
  const set = interior(canvas);
  const { renderer, scene, kit, furniture, clock, fly, actors, character } = set;
  const { station, folder, golden, track } = machinery(kit, furniture);
  const special = golden(scene);

  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  const yaw = 0.42,
    pitch = 0.658;
  const direction = new T.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  );
  const focus = new T.Vector3(),
    target = new T.Vector3(),
    point = new T.Vector3();
  let dirty = true;
  let width,
    height,
    scale,
    unit,
    zoom = 1,
    actual = 1;
  function home() {
    target.set(0, 0, -0.08);
    zoom = 1;
  }
  home();
  focus.copy(target);
  function resize() {
    dirty = true;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(1.7, devicePixelRatio, Math.sqrt(3200000 / (width * height))));
    renderer.setSize(width, height, false);
    scale = Math.min(width / 12.35, height / 7.6);
    if (width < height) scale = Math.min(width / 10.96, height / 9.1);
    view(0);
  }
  function view(dt) {
    const k = dt ? 1 - Math.exp(-dt * 10) : 1;
    actual += (zoom - actual) * k;
    focus.lerp(target, k);
    unit = actual * scale;
    camera.top = height / (2 * unit);
    camera.right = width / (2 * unit);
    camera.bottom = -camera.top;
    camera.left = -camera.right;
    camera.position.copy(focus).addScaledVector(direction, 22);
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  resize();
  function screen(x, y, z) {
    point.set(x, y, z).project(camera);
    return { x: ((point.x + 1) * width) / 2, y: ((1 - point.y) * height) / 2 };
  }
  function ground(x, y, h = 0) {
    point.set((x * 2) / width - 1, 1 - (y * 2) / height, 0).unproject(camera);
    point.addScaledVector(direction, (h - point.y) / direction.y);
    return { x: point.x, z: point.z };
  }
  function move(dx, dy) {
    const h = dy / Math.sin(pitch);
    target.x = clamp(target.x + (Math.cos(yaw) * dx + Math.sin(yaw) * h) / (scale * zoom), -5.3, 5.3);
    target.z = clamp(target.z + (Math.cos(yaw) * h - Math.sin(yaw) * dx) / (scale * zoom), -3.4, 4.6);
  }
  function magnify(ratio, x = width / 2, y = height / 2) {
    const before = zoom;
    zoom = clamp(zoom * ratio, 0.72, Math.max(4.5, 335 / scale));
    move((x - width / 2) * (zoom / before - 1), (y - height / 2) * (zoom / before - 1));
  }
  function look(x, z, y, close) {
    target.set(x, y, z);
    if (close) zoom = Math.min(Math.max(4.5, 335 / scale), Math.max(2.5, 260 / scale));
  }

  const stations = new Map(),
    pool = [];
  character(scene, 'bear', -2.83, 0.238, -3.294, 0.398, 0.33, { extras: 2 });
  character(scene, 'alien', 4.47, 0.198, 2.836, 0.402, 0.24);
  const waitingLine = reception(set, sim);
  const overlays = new Map();
  function remove(g) {
    g.removeFromParent();
    g.traverse((o) => {
      if (o.isMesh && !o.material.transparent) o.geometry.dispose();
      if (o.material?.transparent) o.material.dispose();
    });
  }
  function sync() {
    dirty = true;
    for (const [c, obj] of stations) {
      if (c === sim.at(c.x, c.z) && obj.level === c.level && c.kind !== 'belt') continue;
      remove(obj.g);
      if (obj.actor) actors.splice(actors.indexOf(obj.actor), 1);
      stations.delete(c);
      overlays.get(c)?.remove();
      overlays.delete(c);
    }
    for (const c of sim.cells.values()) {
      if (!stations.has(c)) {
        const g = joint(scene, c.x, 0, c.z);
        const update = station(g, c);
        let actor;
        if (c.kind === 'counter')
          actor = character(g, 'cat', -0.028, 0.226, -0.337, 0.47, 0.36, { color: 0, extras: 2 });
        if (c.kind === 'archive')
          actor = character(g, 'bunny', -0.292, 0.231, -0.252, 0.416, -0.07, { color: 14, extras: 0 });
        if (actor) actor.c = c;
        stations.set(c, { g, update, actor, level: c.level });
      }
      if (!sim.connected(c) && c.kind !== 'belt') {
        if (!overlays.has(c)) {
          const pin = document.createElement('span');
          pin.className = 'warning';
          pin.textContent = '!';
          canvas.parentNode.append(pin);
          overlays.set(c, pin);
        }
      } else {
        overlays.get(c)?.remove();
        overlays.delete(c);
      }
    }
    kit.bake();
    waitingLine(sim.state.time);
    renderer.shadowMap.needsUpdate = true;
  }
  sync();
  const grid = joint(scene);
  for (let z = bounds.back; z <= bounds.front; z++)
    for (let x = bounds.left; x <= bounds.right; x++) {
      if (!allowed(x, z)) continue;
      for (const s of [-1, 1]) {
        kit.block(grid, x + 0.479 * s, 0.012, z, 0.016, 0.01, 0.961, ink);
        kit.block(grid, x, 0.012, z + 0.479 * s, 0.961, 0.01, 0.016, ink);
      }
    }
  kit.bake();
  grid.visible = false;
  for (const o of grid.children) {
    o.castShadow = false;
    o.material = new T.MeshBasicMaterial({ color: '#15594d', opacity: 0.42, transparent: true });
  }
  const marker = new T.Mesh(
    new T.BoxGeometry(0.992, 0.038, 0.992),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.52,
      depthTest: false,
      depthWrite: false,
    }),
  );
  marker.visible = false;
  marker.renderOrder = 8;
  scene.add(marker);
  function highlight(building, c, valid) {
    dirty = true;
    grid.visible = building;
    marker.visible = !!c && allowed(c.x, c.z);
    if (!marker.visible) return;
    marker.position.set(c.x, 0.022, c.z);
    marker.material.color.set(valid ? '#30d68d' : '#f64d38');
  }
  const ray = new T.Raycaster();
  function pick(x, y) {
    ray.setFromCamera({ x: (2 * x) / width - 1, y: 1 - (2 * y) / height }, camera);
    const owners = new Map();
    for (const [c, obj] of stations) owners.set(obj.g, c);
    for (const actor of actors)
      if (actor.root.visible && actor.root.parent.visible && !actor.c) owners.set(actor.root, actor);
    const hit = ray.intersectObjects([...owners.keys()], true).find((h) => !h.object.material.transparent);
    if (hit) {
      let node = hit.object;
      while (!owners.has(node)) node = node.parent;
      return owners.get(node);
    }
    const p = ground(x, y);
    return sim.at(Math.round(p.x), Math.round(p.z));
  }
  const pos = new T.Vector3();
  function paint(dt, elapsed, follow) {
    // When paused, still let the player pan, inspect and build. A stationary
    // camera and unchanged board need no GPU work.
    if (!dt && !dirty && !follow && target.distanceToSquared(focus) < 1e-8 && Math.abs(actual - zoom) < 1e-5)
      return;
    dirty = false;
    const t = sim.state.time;
    clock(t);
    const visitor = fly(t, sim);
    waitingLine(t);
    special.visible = false;
    let n = 0;
    for (const [c, obj] of stations) {
      obj.update?.(t, sim.state.trial);
      if (!c.job) continue;
      const trial = sim.state.trial?.id === c.job.id;
      const file = trial ? special : (pool[n] ?? (pool[n] = folder(scene)));
      if (!trial) n++;
      file.visible = true;
      const pos = track(file, c, sim.at(c.job.x, c.job.z));
      if (c.job.id === follow) look(pos.x, pos.z, pos.y + 0.1);
    }
    for (; n < pool.length; n++) pool[n].visible = false;
    view(elapsed);
    for (const [c, el] of overlays) {
      const p = screen(c.x, c.kind === 'press' ? 2.81 : 1.91, c.z);
      el.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
    }
    const close = [];
    for (const actor of actors) {
      const { doll, root, size, jump, phase, walk, c } = actor;
      if (!root.visible || !root.parent.visible) continue;
      root.getWorldPosition(pos);
      const p = screen(pos.x, pos.y + size * doll.bounds.cy, pos.z);
      const r = unit * size * 2;
      if (actual > 2.16 && r > 135 && p.x > -r && p.y > -r && p.x < width + r && p.y < height + r)
        close.push({ actor, distance: Math.hypot(p.x - width / 2, p.y - height / 2) });
      const action = react(doll.a.life, t - jump);
      const work = c ? bump(completion(c), 0.8, 0.23) : 0;
      const dx = visitor.position.x - pos.x,
        dz = visitor.position.z - pos.z;
      const attention = visitor.visible ? ease(1 - Math.hypot(dx, dz) / 2.76) : 0;
      const glance = (1 - attention) * Math.sin(t * 0.79 + phase) + attention * clamp(dx, -1, 1);
      action.gait = t * 3.85;
      action.walk = walk;
      action.wave ??= work * 0.54;
      action.tilt ??= work * 0.117;
      doll.pose(t, dt, 0.74 * glance, 0.84 - work - 0.24 * Math.sin(2 * t + phase), 0.22, phase, 0, action);
      doll.head.rotation.x -= 0.19;
    }
    close.sort((a, b) => a.distance - b.distance);
    const furry = new Set(close.slice(0, 3).map((v) => v.actor));
    for (const actor of actors) actor.doll.showFur(furry.has(actor));
    renderer.render(scene, camera);
  }
  function stats() {
    return {
      zoom: actual,
      fur: actors.filter((a) => a.doll.fur?.mesh.visible).length,
      dolls: actors.length,
      ...renderer.info.render,
    };
  }
  return {
    resize,
    home,
    screen,
    ground,
    move,
    magnify,
    look,
    highlight,
    pick,
    sync,
    paint,
    stats,
    greet(c) {
      const actor = stations.get(c)?.actor || c;
      actor.jump = sim.state.time;
    },
  };
}
