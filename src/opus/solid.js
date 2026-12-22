import * as T from 'three';
import { panel, swing } from './flat.js';
import { clamp, curve, mix, tau } from './kit.js';
import { names, plates, reading, side, span } from './stuff.js';

// The solid hand. The same parts as flat.js, turned into painted toys that stand in
// a cabinet with the sun on it. A character is a single mesh whose bones are its joints.
const colour = new T.Color();

// ---- relief ----

// How deep the relief of each stuff goes, in cells, how much it tints, how rough it is,
// and how deep are the dents that somebody left while making it.
const finishes = {
  bare: [0, 0, 0.55, 0],
  wood: [0.017, 0.62, 0.4, 0.005],
  clay: [0.036, 0.5, 0.46, 0.02],
  glaze: [0.004, 1, 0.16, 0.007],
  knit: [0.03, 0.9, 0.95, 0.006],
  cord: [0.026, 0.8, 0.9, 0],
  plaster: [0.011, 0.24, 0.85, 0.006],
};
const kinds = Object.keys(finishes);
// How it is wrapped: like a solid block, from three sides, or round and round.
const wraps = { bare: 0, wood: 0, clay: 1, glaze: 1, knit: 2, cord: 2, plaster: 1 };

function emboss() {
  const map = new T.DataArrayTexture(plates(), side, side, names.length);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

const list = (rows) => rows.map((row) => 'vec4(' + row.map((x) => x.toFixed(4)) + ')').join();
const relief = `${reading}
  varying vec4 v_stuff;
  varying vec3 v_spot, v_side;
  const vec4 finishes[${kinds.length}] = vec4[${kinds.length}](${list(Object.values(finishes))});
  const int wraps[${kinds.length}] = int[${kinds.length}](${kinds.map((name) => wraps[name]).join()});
  vec3 feel(vec2 at, float layer) {
    vec3 s = touch(at, layer, .3);
    return vec3(dot(s.xy, dFdx(at)), dot(s.xy, dFdy(at)), s.z);
  }
  vec3 relief(int kind) {
    float layer = float(kind) - 1., seed = fract(v_stuff.x) * 6.28;
    if (kind == 0) return vec3(0);
    if (wraps[kind] == 2) return feel(v_stuff.yz, layer);
    vec3 p = v_spot / ${span} + seed * vec3(1.7, 2.9, 2.3);
    if (wraps[kind] == 0 && v_stuff.y > .5) p = p.yxz;
    // The rings of a block are sheets that cross it, not quite square to us.
    if (wraps[kind] == 0) return feel(vec2(p.x * cos(.5 + seed * .13) + p.z * sin(.5 + seed * .13), p.y), layer);
    vec3 w = pow(abs(v_side), vec3(5));
    return (feel(p.zy, layer) * w.x + feel(p.xz, layer) * w.y + feel(p.xy, layer) * w.z) / (w.x + w.y + w.z);
  }
  // Which way the surface leans at this pixel, in cells.
  vec2 rise(vec4 finish, vec3 bumps) {
    vec3 q = v_spot * 13. + fract(v_stuff.x) * 40.;
    float dents = dot(sin(q), cos(q.zxy * .83));
    return bumps.xy * finish.x * ${(side / 2).toFixed(1)} + vec2(dFdx(dents), dFdy(dents)) * finish.w;
  }`;

// Every material is dressed the same way and has the last word on what is its own.
const shine = [['roughnessmap_fragment', 'float roughnessFactor = mix(finish.z, .16, v_stuff.w);']];
function dress(material, swatches, size, own = []) {
  const after = (chunk, text) => [chunk, '#include <' + chunk + '>\n' + text];
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { swatches: { value: swatches }, size: { value: size } });
    const edit = (which, pairs) => {
      for (const [chunk, text] of pairs)
        shader[which] = shader[which].replace('#include <' + chunk + '>', text);
    };
    edit('vertexShader', [
      after(
        'common',
        'attribute vec4 stuff; uniform float size; varying vec4 v_stuff; varying vec3 v_spot, v_side;',
      ),
      after('begin_vertex', 'v_stuff = stuff; v_spot = position * size; v_side = normal;'),
    ]);
    edit('fragmentShader', [
      after('common', relief),
      after(
        'color_fragment',
        `int kind = int(v_stuff.x);
        vec4 finish = finishes[kind];
        vec3 bumps = relief(kind);
        diffuseColor.rgb *= max(0., 1. + 2. * finish.y * bumps.z);`,
      ),
      after(
        'normal_fragment_maps',
        `{
          vec3 dx = -dFdx(vViewPosition), dy = -dFdy(vViewPosition);
          vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
          float det = dot(dx, r1) * faceDirection;
          vec2 up = rise(finish, bumps);
          normal = normalize(abs(det) * normal - sign(det) * (up.x * r1 + up.y * r2));
        }`,
      ),
      ...own,
    ]);
  };
  material.customProgramCacheKey = () => String(own);
  return material;
}

// How many times a swatch goes around a part and along it. Stitches and strands meet
// at the back, so there is a whole number of them.
function wrap({ type, stuff, wide, side: long }, size) {
  if (type === 'slab') return [size / span, size / span];
  const girth = wide * tau;
  if (stuff === 'cord') return [1, (3 * long) / (8 * girth)];
  return [Math.max(3, Math.round((16 * girth * size) / span)) / 16, (long * size) / span];
}

// Something flat, all of it of the same stuff.
function cut(geometry, stuff, from) {
  const { count } = geometry.attributes.position;
  const data = Float32Array.from({ length: 4 * count }, (_, i) => (i % 4 ? 0 : kinds.indexOf(stuff) + from));
  return geometry.setAttribute('stuff', new T.BufferAttribute(data, 4));
}

// ---- shapes ----

function shrink(picture, n) {
  const small = document.createElement('canvas');
  small.width = picture.width / n;
  small.height = picture.height / n;
  small.getContext('2d').drawImage(picture, 0, 0, small.width, small.height);
  return small;
}

function sculpt(creature, width, size) {
  const position = [],
    normal = [],
    uv = [],
    color = [],
    bone = [],
    stuff = [],
    index = [];
  const { joints, parts } = creature;

  // Every painted part gets a strip of one shared picture. Plain ones use a white corner.
  const strips = new Map();
  let high = 16;
  for (const part of parts) {
    if (!part.paint.length) continue;
    const h = Math.round(clamp((width * part.side) / (part.wide * tau), width / 8, width));
    strips.set(part, [high, h]);
    high += h + 8;
  }
  high = Math.ceil(high / 4) * 4;
  const picture = document.createElement('canvas');
  picture.width = strips.size ? width : 8;
  picture.height = high;
  const c = picture.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 8, 8);
  for (const [part, [y, h]] of strips) {
    c.fillStyle = part.ink;
    c.fillRect(0, y - 4, width, h + 8);
    for (const { ink, points } of part.paint) {
      c.beginPath();
      for (const turn of [-1, 0, 1]) {
        points.forEach(([u, v], i) => c[i ? 'lineTo' : 'moveTo']((u + 0.5 + turn) * width, y + (1 - v) * h));
        c.closePath();
      }
      c.fillStyle = ink;
      c.fill();
    }
  }

  for (const part of parts) {
    if (part.only === 'flat') continue;
    const id = joints.indexOf(part.j),
      strip = strips.get(part);
    const made = part.plain || part.gloss ? 'bare' : part.stuff,
      kind = kinds.indexOf(made) + 0.05 + 0.9 * part.from;
    const [around, along] = made === 'bare' ? [0, 0] : wrap(part, size);
    // Wood only has to know which way the board lies.
    const board = made === 'wood' ? Number(Boolean(part.lie)) : null;
    const tint = colour.set(strip ? '#ffffff' : part.ink).toArray();
    const [px, py, pz] = part.type === 'tube' ? [0, 0, 0] : part.p;
    const { r } = part;

    const vertex = (x, y, z, nx, ny, nz, u = 0, v = 0) => {
      const size = Math.hypot(nx, ny, nz) || 1;
      position.push(px + x, py + y, pz + z);
      normal.push(nx / size, ny / size, nz / size);
      uv.push(
        ...(strip ? [u, 1 - (strip[0] + (1 - v) * strip[1]) / high] : [4 / picture.width, 1 - 4 / high]),
      );
      color.push(...tint);
      bone.push(id, 0, 0, 0);
      stuff.push(kind, board ?? around * u, along * v, part.gloss ?? 0);
      return position.length / 3 - 1;
    };
    // Triangles face the way their normals point, whichever way they were listed.
    const tri = (a, b, c) => {
      const [u, v] = [b, c].map((i) => [0, 1, 2].map((k) => position[i * 3 + k] - position[a * 3 + k]));
      const n = [0, 1, 2].map((k) => normal[a * 3 + k] + normal[b * 3 + k] + normal[c * 3 + k]);
      const way =
        (u[1] * v[2] - u[2] * v[1]) * n[0] +
        (u[2] * v[0] - u[0] * v[2]) * n[1] +
        (u[0] * v[1] - u[1] * v[0]) * n[2];
      index.push(a, ...(way < 0 ? [c, b] : [b, c]));
    };
    const sheet = (n, m, at) => {
      const first = position.length / 3;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) vertex(...at(i / n, j / m));
      for (let j = 0; j < m; j++)
        for (let i = 0; i < n; i++) {
          const a = first + j * (n + 1) + i,
            b = a + n + 1;
          tri(a, a + 1, b);
          tri(a + 1, b + 1, b);
        }
    };
    // Enough sides to look round: the error grows with the size and falls with their square.
    const fine = (size, most) => Math.round(clamp(3.6 * Math.sqrt(size * width), 10, most));

    if (part.type === 'ball') {
      const [rx, ry, rz] = r,
        q = part.corner;
      const n = q > 2 ? 48 : fine(Math.max(rx, ry), 64);
      sheet(n, n >> 1, (u, v) => {
        const a = (u - 0.5) * tau,
          b = (v - 0.5) * Math.PI;
        const d = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
        const k = q > 2 ? d.reduce((sum, x) => sum + Math.abs(x) ** q, 0) ** (-1 / q) : 1;
        const [x, y, z] = d.map((s) => s * k);
        const out = (s) => Math.sign(s) * Math.abs(s) ** (q - 1);
        return [x * rx, y * ry, z * rz, out(x) / rx, out(y) / ry, out(z) / rz, u, v];
      });
    }

    if (part.type === 'turned') {
      const { profile, deep } = part,
        last = profile.length - 1;
      sheet(fine(part.wide, 64), last, (u, v) => {
        const a = (u - 0.5) * tau,
          i = Math.round(v * last);
        const [radius, y] = profile[i],
          [r0, y0] = profile[Math.max(0, i - 1)],
          [r1, y1] = profile[Math.min(last, i + 1)];
        const nr = y1 - y0,
          ny = r0 - r1;
        return [
          radius * Math.sin(a),
          y,
          radius * deep * Math.cos(a),
          nr * Math.sin(a),
          ny,
          (nr * Math.cos(a)) / deep,
          u,
          v,
        ];
      });
    }

    if (part.type === 'cap')
      sheet(30, 5, (u, v) => {
        const a = u * tau,
          b = v * part.wide;
        const d = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)];
        return [d[0] * r, d[1] * r, d[2] * r - part.p[2], ...d];
      });

    if (part.type === 'lid')
      sheet(fine(r, 44), 14, (u, v) => {
        const a = (u - 0.5) * tau * part.up,
          b = (v * Math.PI) / 2;
        const d = [Math.cos(b) * Math.sin(a), Math.sin(b) * part.up, Math.cos(b) * Math.cos(a)];
        return [...d.map((x) => x * r), ...d, u, v];
      });

    if (part.type === 'slab') {
      const { outline, thick } = part,
        n = outline.length;
      const [mx, my] = outline.reduce(([x, y], q) => [x + q[0] / n, y + q[1] / n], [0, 0]);
      const soft = Math.min(thick / 2, 0.016);
      // Rounded edges on both faces, then a flat fan to close each of them.
      const steps = [0, 0.35, 0.7, 1].map((t) => (t * Math.PI) / 2);
      const rims = [...steps.map((s) => [s, 1]).reverse(), ...steps.map((s) => [s, -1])];
      let area = 0;
      outline.forEach(([x, y], i) => {
        const [u, v] = outline[(i + 1) % n];
        area += x * v - u * y;
      });
      const way = Math.sign(area);
      const edges = outline.map(([x, y], i) => {
        const [ax, ay] = outline[(i + n - 1) % n],
          [bx, by] = outline[(i + 1) % n];
        const l = Math.hypot(bx - ax, by - ay) || 1,
          nx = (way * (by - ay)) / l,
          ny = (way * (ax - bx)) / l;
        // Close to a tip there is less room for the edge to turn in.
        let room = soft;
        for (const [u, v] of outline) {
          const into = (x - u) * nx + (y - v) * ny;
          if (into > 1e-6) room = Math.min(room, (0.45 * ((x - u) ** 2 + (y - v) ** 2)) / into);
        }
        return [x, y, nx, ny, room];
      });
      sheet(n, rims.length - 1, (u, v) => {
        const [x, y, nx, ny, room] = edges[Math.round(u * n) % n];
        const [s, face] = rims[Math.round(v * (rims.length - 1))];
        const inset = room * (1 - Math.cos(s));
        const z = face * (thick / 2 - soft + soft * Math.sin(s));
        return [
          x - nx * inset,
          y - ny * inset,
          z,
          nx * Math.cos(s),
          ny * Math.cos(s),
          face * Math.sin(s),
          x,
          y,
        ];
      });
      const start = position.length / 3 - (n + 1) * rims.length;
      for (const face of [1, -1]) {
        const middle = vertex(mx, my, (face * thick) / 2, 0, 0, face, mx, my);
        const edge = face > 0 ? start : start + (n + 1) * (rims.length - 1);
        for (let i = 0; i < n; i++) tri(middle, edge + i, edge + i + 1);
      }
    }

    if (part.type === 'tube') {
      const line = part.line.length === 2 ? curve(part.line, 4) : part.line;
      const last = line.length - 1;
      let side = null;
      const frames = line.map((_, i) => {
        const a = line[Math.max(0, i - 1)],
          b = line[Math.min(last, i + 1)];
        const t = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        side ??= Math.abs(t.z) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1);
        side = side.clone().addScaledVector(t, -side.dot(t)).normalize();
        return [side, new T.Vector3().crossVectors(t, side), t];
      });
      // A few more rings at each end round off the tips.
      const tip = [0, 0.3, 0.6, 0.85].map((a) => [Math.cos(a * 1.57), Math.sin(a * 1.57)]);
      const caps = [
        ...tip.map(([along, wide]) => [0, -along, wide]),
        ...line.map((_, i) => [i, 0, 1]),
        ...tip.map(([along, wide]) => [last, along, wide]).reverse(),
      ];
      sheet(fine(r * 3, 20), caps.length - 1, (u, v) => {
        const [i, along, wide] = caps[Math.round(v * (caps.length - 1))];
        const [s, b, t] = frames[i],
          a = u * tau;
        const n = s
          .clone()
          .multiplyScalar(Math.cos(a) * wide)
          .addScaledVector(b, Math.sin(a) * wide)
          .addScaledVector(t, along);
        return [...line[i].map((x, k) => x + r * n.getComponent(k)), n.x, n.y, n.z, u, i / last];
      });
    }
  }

  const geometry = new T.BufferGeometry();
  const set = (name, data, n, Type = Float32Array) =>
    geometry.setAttribute(name, new T.BufferAttribute(new Type(data), n));
  set('position', position, 3);
  set('normal', normal, 3);
  set('uv', uv, 2);
  set('color', color, 3);
  set('stuff', stuff, 4);
  set('skinIndex', bone, 4, Uint16Array);
  const weight = new Float32Array(bone.length);
  for (let i = 0; i < weight.length; i += 4) weight[i] = 1;
  set('skinWeight', weight, 4);
  geometry.setIndex(new T.BufferAttribute(new Uint32Array(index), 1));
  const map = new T.CanvasTexture(picture);
  // Any smaller than a quarter and the strips would run into each other.
  map.mipmaps = [1, 2, 4].map((n) => shrink(picture, n));
  map.generateMipmaps = false;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return { geometry, map };
}

// Long edges need extra points: the light inside a niche is worked out at its corners.
const dense = (outline, step = 0.09) =>
  outline.flatMap(([x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length];
    const n = Math.max(1, Math.round(Math.hypot(u - x, v - y) / step));
    return Array.from({ length: n }, (_, k) => [mix(x, u, k / n), mix(y, v, k / n)]);
  });

function niches({ tiles, inks, w, h, unit }) {
  const position = [],
    normal = [],
    color = [],
    stuff = [],
    index = [];
  const front = new T.Shape(
    [
      [-1, 1],
      [w / unit + 1, 1],
      [w / unit + 1, -h / unit - 1],
      [-1, -h / unit - 1],
    ].map((p) => new T.Vector2(...p)),
  );
  for (const tile of tiles) {
    const { outline, deep, wall, x, y, w: wide, h: tall } = tile;
    const line = dense(outline),
      n = line.length;
    front.holes.push(new T.Path(line.map((p) => new T.Vector2(...p))));
    const tint = colour.set(wall).toArray();
    // How much of the opening each point can see. That is all the skylight it gets.
    const lamps = [];
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 7; j++) lamps.push([x + ((i + 0.5) / 7 - 0.5) * wide, y + ((j + 0.5) / 7) * tall]);
    const vertex = (px, py, pz, nx, ny, nz) => {
      let open = 0;
      for (const [lx, ly] of lamps) {
        const dx = lx - px,
          dy = ly - py,
          dz = 0.02 - pz,
          d = dx * dx + dy * dy + dz * dz;
        open += (Math.max(0, dx * nx + dy * ny + dz * nz) * dz) / (d * d);
      }
      position.push(px, py, pz);
      normal.push(nx, ny, nz);
      color.push(...tint);
      stuff.push(kinds.indexOf('plaster') + 0.5, 0, 0, Math.min(1, (open * wide * tall) / (49 * Math.PI)));
      return position.length / 3 - 1;
    };
    const depths = [0, 0.04, 0.1, 0.2, 0.34, 0.5, 0.7, 0.85, 0.95, 1].map((t) => -t * deep);
    line.forEach(([ax, ay], i) => {
      const [bx, by] = line[(i + 1) % n];
      const l = Math.hypot(bx - ax, by - ay),
        nx = (ay - by) / l,
        ny = (bx - ax) / l;
      const row = depths.map((z) => [vertex(ax, ay, z, nx, ny, 0), vertex(bx, by, z, nx, ny, 0)]);
      for (let k = 1; k < row.length; k++)
        index.push(row[k - 1][0], row[k - 1][1], row[k][0], row[k][0], row[k - 1][1], row[k][1]);
    });
    const cx = x,
      cy = y + tall / 2;
    const rings = [1, 0.96, 0.88, 0.74, 0.5, 0.25].map((s) =>
      line.map(([px, py]) => vertex(cx + (px - cx) * s, cy + (py - cy) * s, -deep, 0, 0, 1)),
    );
    const middle = vertex(cx, cy, -deep, 0, 0, 1);
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      for (let j = 1; j < rings.length; j++)
        index.push(rings[j - 1][i], rings[j - 1][k], rings[j][i], rings[j - 1][k], rings[j][k], rings[j][i]);
      index.push(rings[rings.length - 1][i], rings[rings.length - 1][k], middle);
    }
  }
  const geometry = new T.BufferGeometry();
  const set = (name, data, n) =>
    geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(data), n));
  set('position', position, 3);
  set('normal', normal, 3);
  set('color', color, 3);
  set('stuff', stuff, 4);
  geometry.setIndex(index);
  const face = cut(new T.ShapeGeometry(front), 'plaster', 0.5);
  return { geometry, face, ink: inks.frame };
}

// The doors are painted by the other hand, all of them on one picture.
function doors({ tiles, w, h, unit }, swatches) {
  const picture = document.createElement('canvas');
  const k = Math.min(2 * unit, 2048 / Math.max(w / unit, h / unit));
  picture.width = Math.ceil((w / unit) * k);
  picture.height = Math.ceil((h / unit) * k);
  const c = picture.getContext('2d');
  c.setTransform(k, 0, 0, -k, 0, 0);
  for (const tile of tiles) panel(c, tile);
  const map = new T.CanvasTexture(picture);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = dress(new T.MeshStandardMaterial({ map, side: T.DoubleSide }), swatches, 1, shine);
  return tiles.map((tile, i) => {
    const edge = tile.hinge < 0 ? tile.left : tile.right;
    const geometry = new T.ShapeGeometry(new T.Shape(tile.outline.map((p) => new T.Vector2(...p))));
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, (position.getX(i) * unit) / w, 1 + (position.getY(i) * unit) / h);
    geometry.translate(-edge, 0, 0);
    const mesh = new T.Mesh(cut(geometry, 'wood', 0.05 + ((i * 0.618) % 0.9)), material);
    mesh.position.set(edge, 0, 0.004);
    return { mesh, tile };
  });
}

// What the shiny ones reflect: a room in the dark with one window, high on the left.
function room(renderer) {
  const scene = new T.Scene(),
    pane = new T.PlaneGeometry(1, 1);
  scene.background = new T.Color('#5b4a86').multiplyScalar(0.42);
  for (const [ink, power, w, h, ...at] of [
    ['#fff6e8', 5.6, 4, 4.4, -3.4, 4.6, 3.4],
    ['#d3d6ff', 1.3, 3, 7, 5.5, 0.5, 2],
    ['#d3d6ff', 0.5, 9, 5, 0, 1.5, 7],
  ]) {
    const mesh = new T.Mesh(pane, new T.MeshBasicMaterial({ side: T.DoubleSide }));
    mesh.material.color.set(ink).multiplyScalar(power);
    mesh.position.set(...at);
    mesh.scale.set(w, h, 1);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  }
  const maker = new T.PMREMGenerator(renderer);
  const { texture } = maker.fromScene(scene, 0.01);
  maker.dispose();
  return texture;
}

export function create(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  // An older one would only paint it black.
  if (!renderer.capabilities.isWebGL2) throw new Error('The solid hand needs WebGL 2');
  renderer.toneMapping = T.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.sortObjects = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(),
    cast = new T.Group();
  const sun = new T.DirectionalLight('#fff0d9', 2.7);
  sun.castShadow = true;
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.0006;
  const furnish = () => (scene.environment = room(renderer));
  furnish();
  // A phone may take the graphics away for a while, and the room goes with them.
  canvas.addEventListener('webglcontextrestored', furnish);
  scene.add(sun, sun.target, cast);

  const swatches = emboss();
  const wall = dress(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, shadowSide: T.DoubleSide }),
    swatches,
    1,
    [['aomap_fragment', 'reflectedLight.indirectDiffuse *= .5 + .9 * v_stuff.w;']],
  );
  // The front is a page, so the sun does not light it, but it does cast a shadow.
  const frame = dress(new T.MeshBasicMaterial({ shadowSide: T.DoubleSide }), swatches, 1);
  let contents = [],
    big;

  function put({ mesh, tile, door }) {
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    cast.add(mesh);
    contents.push({ mesh, tile, door });
  }

  function clear() {
    for (const { mesh } of contents) {
      cast.remove(mesh);
      mesh.geometry.dispose();
      mesh.skeleton?.dispose();
      if (!mesh.material.map) continue;
      mesh.material.map.dispose();
      mesh.material.dispose();
    }
    contents = [];
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }

  return {
    size(w, h, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
    },
    load(cabinet) {
      clear();
      const { geometry, face, ink } = niches(cabinet);
      frame.color.set(ink);
      for (const mesh of [new T.Mesh(geometry, wall), new T.Mesh(face, frame)]) put({ mesh });
      for (const { mesh, tile } of doors(cabinet, swatches)) put({ mesh, tile, door: true });
      big = 420 / (renderer.getPixelRatio() * cabinet.unit);
      const w = cabinet.w / cabinet.unit,
        h = cabinet.h / cabinet.unit;
      const across = w / 2 + 1,
        up = h / 2 + 1;
      Object.assign(sun.shadow.camera, {
        left: -across,
        right: across,
        top: up,
        bottom: -up,
        near: 1,
        far: 40,
      });
      // Two texels of shadow for every pixel, as far as it goes.
      const most = Math.min(
        4096,
        renderer.capabilities.maxTextureSize,
        Math.ceil(4 * across * cabinet.unit * renderer.getPixelRatio()),
      );
      sun.shadow.mapSize.set(most, Math.round((most * up) / across));
      sun.shadow.camera.updateProjectionMatrix();
      sun.target.position.set(w / 2, -h / 2, 0);
    },
    add(tile) {
      const { creature, w, h, scale } = tile;
      const { geometry, map } = sculpt(creature, Math.min(w, h) > big ? 1024 : 512, scale);
      const material = dress(
        new T.MeshStandardMaterial({ map, vertexColors: true, side: T.DoubleSide }),
        swatches,
        scale,
        shine,
      );
      const mesh = new T.SkinnedMesh(geometry, material);
      const skeleton = new T.Skeleton(creature.joints.map(() => new T.Bone()));
      skeleton.update = () => {
        const { boneMatrices: out, boneTexture } = skeleton;
        creature.joints.forEach(({ m }, i) => {
          for (let k = 0; k < 4; k++) {
            for (let l = 0; l < 3; l++) out[i * 16 + k * 4 + l] = m[k * 3 + l];
            out[i * 16 + k * 4 + 3] = k === 3 ? 1 : 0;
          }
        });
        if (boneTexture) boneTexture.needsUpdate = true;
      };
      mesh.bind(skeleton, new T.Matrix4());
      put({ mesh, tile });
    },
    rest() {
      clear();
      renderer.setSize(1, 1, false);
    },
    draw(cabinet) {
      for (const { mesh, tile, door } of contents) {
        if (!tile) continue;
        mesh.visible = door ? tile.door > 0 : tile.door < 1;
        if (!door) continue;
        const { turn, size } = swing(tile);
        mesh.rotation.y = tile.hinge * turn;
        mesh.scale.x = size || 1;
      }
      const {
        eye,
        sun: [a, b],
      } = cabinet;
      const w = cabinet.w / cabinet.unit,
        h = cabinet.h / cabinet.unit;
      sun.position.copy(sun.target.position).add(new T.Vector3(a, b, 1).setLength(20));
      // The front of the cabinet is the window: moving the eye only moves what is behind it.
      const near = eye.far - 3,
        k = near / eye.far;
      camera.position.set(eye.x, eye.y, eye.far);
      camera.projectionMatrix.makePerspective(
        -eye.x * k,
        (w - eye.x) * k,
        -eye.y * k,
        (-h - eye.y) * k,
        near,
        eye.far + 4,
      );
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      renderer.render(scene, camera);
    },
  };
}
