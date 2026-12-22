import * as T from 'three';
import { mulberry32 } from '../../rng.js';

const tau = Math.PI * 2;
const white = new T.Color('#fff5d9');
export function tint(color, strength) {
  const c = new T.Color(color);
  return strength < 0 ? c.multiplyScalar(1 + strength) : c.lerp(white, strength);
}

// A repeatable swatch. The finer fibres cross the twill or follow the
// cords. Use the same relief on the shaded and the illuminated side.
function cloth(cut) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const r = mulberry32(107 + cut);
  const a = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v =
        174 +
        104 * (r() - 0.5) +
        9 * Math.sin((x * tau) / 64 + Math.sin((y * tau) / 32)) +
        7 * Math.sin(((x + y * 2) * tau) / 128);
      if (cut === 1)
        v +=
          39 * Math.sin(((y + (Math.floor(x / 16) % 2 ? x : -x)) * tau) / 8) + 13 * Math.cos((x * tau) / 4);
      if (cut === 2)
        v +=
          46 * Math.cos(((x + 0.4 * Math.sin((y * tau) / 16)) * tau) / 12.8) + 15 * Math.sin((y * tau) / 4);
      const i = 4 * (y * size + x);
      a.data[i] = a.data[i + 1] = a.data[i + 2] = v;
      a.data[i + 3] = 255;
    }
  ctx.putImageData(a, 0, 0);
  for (let i = 0; i < 23500; i++) {
    const x = r() * size,
      y = r() * size;
    const theta =
      cut === 2
        ? r() * 0.6 + 1.24
        : cut === 1
          ? (Math.floor(x / 16) % 2 ? -1 : 1) * 0.86 + r() * 0.3
          : tau * r();
    const length = 3 + Math.pow(r(), 2) * (cut === 3 ? 34 : 16);
    const dx = Math.cos(theta) * length,
      dy = Math.sin(theta) * length;
    ctx.strokeStyle = r() < 0.45 ? '#483e386b' : '#fffdf589';
    ctx.lineWidth = 0.25 + r() * 1.04;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 0.7 * dx + r() * 6 - 3, y + 0.45 * dy + r() * 6 - 3, x + dx, y + dy);
    ctx.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function materials() {
  const nap = (m) => {
    m.onBeforeCompile = (shader) => {
      if (m.side === T.DoubleSide)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        normal *= faceDirection;
      `,
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float fuzz = pow(1.0 - clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0), 3.2);
        outgoingLight += (0.15 + 0.8*diffuseColor.rgb) * fuzz * (0.55 + 0.38*normal.y - 0.18*normal.x);
        #include <opaque_fragment>
      `,
      );
    };
    m.customProgramCacheKey = () => 'nap' + m.side;
    return m;
  };
  const matte = (settings = {}) =>
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, ...settings });
  return {
    fabric: Array.from({ length: 4 }, (_, i) => {
      const map = cloth(i);
      return nap(matte({ map, bumpMap: map, bumpScale: 0.0045, color: new T.Color(1.36, 1.36, 1.36) }));
    }),
    thread: matte(),
    glass: matte({ roughness: 0.22 }),
    metal: matte({ roughness: 0.38, metalness: 0.4 }),
    glint: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    fuzz: nap(matte({ side: T.DoubleSide })),
  };
}

export function joint(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export const power = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

// Interpolate a closed ring at each latitude; share the normals across
// the texture seam. map() is also used to locate embroidery and sockets.
export function skin(map, n, m) {
  const p = [],
    uv = [],
    indices = [];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      p.push(...map((i / n - 0.5) * tau, (j / m - 0.5) * Math.PI));
      uv.push(i / n, j / m);
      if (i === n || j === m) continue;
      const a = j * (n + 1) + i,
        b = a + n + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const normals = g.attributes.normal;
  const v = new T.Vector3(),
    w = new T.Vector3();
  for (let j = 0; j <= m; j++) {
    const a = j * (n + 1);
    v.fromBufferAttribute(normals, a)
      .add(w.fromBufferAttribute(normals, a + n))
      .normalize();
    normals.setXYZ(a, v.x, v.y, v.z);
    normals.setXYZ(a + n, v.x, v.y, v.z);
  }
  return g;
}

// Short triangular fibres growing from the model. The colouring at the
// root includes the same socket shadows as the underlying cloth.
function bristles(g, r, count, length) {
  const { position, normal, color } = g.attributes;
  const xyz = [],
    rgb = [],
    nn = [];
  const point = new T.Vector3(),
    n = new T.Vector3(),
    dir = new T.Vector3(),
    w = new T.Vector3();
  const temp = new T.Vector3(),
    c = new T.Color();
  for (let i = 0; i < count; i++) {
    const k = 3 * Math.floor((r() * g.index.count) / 3);
    const a = g.index.getX(k),
      b = g.index.getX(k + 1),
      d = g.index.getX(k + 2);
    const u = r(),
      v = r() * (1 - u);
    point
      .fromBufferAttribute(position, a)
      .multiplyScalar(1 - u - v)
      .addScaledVector(temp.fromBufferAttribute(position, b), u)
      .addScaledVector(temp.fromBufferAttribute(position, d), v);
    n.fromBufferAttribute(normal, a)
      .multiplyScalar(1 - u - v)
      .addScaledVector(temp.fromBufferAttribute(normal, b), u)
      .addScaledVector(temp.fromBufferAttribute(normal, d), v)
      .normalize();
    dir
      .set(r() - 0.5, r() - 0.68, r() - 0.5)
      .addScaledVector(n, 0.62)
      .normalize();
    w.crossVectors(dir, n)
      .normalize()
      .multiplyScalar(0.0017 + 0.004 * r());
    const al = length * (0.23 + 1.12 * r() ** 2) * (r() < 0.03 ? 2 : 1);
    point.addScaledVector(n, -0.005);
    xyz.push(point.x - w.x, point.y - w.y, point.z - w.z, point.x + w.x, point.y + w.y, point.z + w.z);
    point.addScaledVector(dir, al);
    xyz.push(point.x, point.y, point.z);
    c.fromBufferAttribute(color, a).multiplyScalar(0.42 + 1.08 * r());
    if (r() < 0.1) c.lerp(white, 0.13);
    for (let j = 0; j < 3; j++) {
      nn.push(n.x, n.y, n.z);
      if (j === 2) c.lerp(white, 0.07);
      rgb.push(c.r, c.g, c.b);
    }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nn, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  return out;
}

// Bake rigid details sharing the same joint and material into one draw.
// Local groups only survive on the hinges that actually move.
function batch(parent, material, geos) {
  const geo = geos.length === 1 ? geos[0] : new T.BufferGeometry();
  if (geos.length > 1) {
    const vertices = geos.reduce((sum, g) => sum + g.attributes.position.count, 0);
    for (const key of ['position', 'normal', 'color', 'uv']) {
      const stride = key === 'uv' ? 2 : 3;
      if (key === 'uv' && !material.map) continue;
      const array = new Float32Array(vertices * stride);
      let offset = 0;
      for (const g of geos) {
        if (g.attributes[key]) array.set(g.attributes[key].array, offset);
        offset += g.attributes.position.count * stride;
      }
      geo.setAttribute(key, new T.BufferAttribute(array, stride));
    }
    const indices = [];
    let offset = 0;
    for (const g of geos) {
      for (let j = 0; j < (g.index?.count ?? g.attributes.position.count); j++)
        indices.push(offset + (g.index ? g.index.getX(j) : j));
      offset += g.attributes.position.count;
    }
    geo.setIndex(indices);
  }
  const mesh = new T.Mesh(geo, material);
  mesh.castShadow = mesh.receiveShadow = material.side !== T.DoubleSide && !material.isMeshBasicMaterial;
  parent.add(mesh);
}

export function workshop(mats, small, seed, finish) {
  const r = mulberry32(seed),
    bins = new Map();
  function add(parent, geo, color, kind = 'thread', { density = 0, length = 0.046, repeat = 1, shade } = {}) {
    const p = geo.attributes.position;
    if (color) {
      const base = new T.Color(color).multiplyScalar(small && kind === 'glint' ? 3.4 : 1),
        colors = new Float32Array(3 * p.count);
      for (let j = 0; j < p.count; j++) {
        const s = shade ? shade(p.getX(j), p.getY(j), p.getZ(j)) : 1;
        colors[j * 3] = s * base.r;
        colors[j * 3 + 1] = s * base.g;
        colors[j * 3 + 2] = s * base.b;
      }
      geo.setAttribute('color', new T.BufferAttribute(colors, 3));
    }
    if (repeat !== 1) {
      const uv = geo.attributes.uv;
      const [x, y] = Array.isArray(repeat) ? repeat : [repeat, repeat];
      for (let j = 0; j < uv.count; j++) uv.setXY(j, x * uv.getX(j), y * uv.getY(j));
    }
    // Small eyes share the thread shader, including their painted-in highlights.
    const soft = small && ['metal', 'glass', 'glint'].includes(kind);
    const mat = typeof kind === 'number' ? mats.fabric[kind] : soft ? mats.thread : mats[kind];
    if (!bins.has(parent)) bins.set(parent, new Map());
    const bin = bins.get(parent);
    if (!bin.has(mat)) bin.set(mat, []);
    bin.get(mat).push(geo);
    if (density && (!small || density > 7000)) {
      const furry = finish === 3;
      const count = Math.floor(density * (small ? 0.034 : 1) * (furry ? 1.6 : 1));
      add(parent, bristles(geo, r, count, length * (furry ? 2.36 : 1)), null, 'fuzz');
    }
    return geo;
  }
  function bead(parent, at, radii, color, kind, opts = {}) {
    const n = opts.detail ?? (small ? 10 : 22);
    const g = new T.SphereGeometry(1, n, Math.ceil(n * 0.68));
    g.scale(...radii);
    if (opts.rot) g.rotateZ(opts.rot);
    g.translate(...at);
    return add(parent, g, color, kind, opts);
  }
  function thread(parent, points, radius, color, kind = 'thread', closed = false) {
    const path = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      closed,
    );
    const n = points.length === 2 ? 1 : Math.max(4, Math.ceil(points.length * (small ? 1 : 2.4)));
    const g = new T.TubeGeometry(path, n, radius, small ? 5 : 8, closed);
    return add(parent, g, color, kind);
  }
  function loop(parent, at, radius, thick, color, kind = 'thread', ratio = 1) {
    const g = new T.TorusGeometry(radius, thick, small ? 5 : 9, small ? 16 : 36);
    g.scale(1, ratio, 1);
    g.translate(...at);
    add(parent, g, color, kind);
  }
  function finishModel() {
    for (const [parent, bin] of bins) for (const [mat, geos] of bin) batch(parent, mat, geos);
    bins.clear();
  }
  return { small, add, bead, thread, loop, finishModel };
}
