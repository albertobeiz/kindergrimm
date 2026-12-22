import * as T from 'three';
import { mulberry32 } from '../../rng.js';

// Each lock follows a curved guide. The tapered ribbons face the viewer,
// but their roots and tips stay in model space as the animal turns.
const vertexShader = `
  attribute vec3 root, direction, strandNormal;
  attribute vec4 strand;
  uniform vec4 breeze;
  uniform vec3 brush, dye;
  uniform vec4 lamp;
  uniform float curl;
  varying vec3 pigment;
  varying float edge;

  void main() {
    float t = position.y;
    float phase = strand.x;
    float len = strand.y;
    vec3 n = strandNormal;
    vec3 N = normalize(normalMatrix * n);
    float unit = length(modelViewMatrix[0].xyz);
    vec3 anchor = (modelViewMatrix * vec4(root,1.)).xyz;
    vec3 local = mat3(modelViewMatrix)*direction/unit;
    vec2 delta = (anchor.xy - modelViewMatrix[3].xy)/unit - brush.xy;
    float touch = brush.z * smoothstep(-.2,.5,N.z) * exp(-6.*dot(delta,delta));
    vec3 air = vec3(breeze.y, breeze.z, 0.);
    air.x += .093 * sin(breeze.x*2.7 + root.y*5. + root.z*2. + phase*.22);
    air.y += .055 * sin(breeze.x*3.1 + root.x*5. + phase*.32);
    air += N * breeze.w;
    air.xy += touch * delta * 4.1;
    air -= N * touch * .73;
    vec3 bend = local - N*.93 + air;
    vec3 tangent = normalize(cross(N, vec3(.4,.96,-.3)));
    float twist = curl * sin(phase + 8.5*t);
    vec3 offset = (N*.94 + t*(bend + tangent*twist))*t;
    vec3 dir = normalize(N*.94 + 2.*t*(bend + tangent*twist));
    vec3 point = anchor + offset * len * unit;
    vec2 widthDir = normalize(vec2(-dir.y,dir.x)+vec2(.0001));
    float taper = 1.-t*t*.95;
    point.xy += widthDir * position.x * strand.z * taper * unit;
    gl_Position=projectionMatrix*vec4(point,1.);
    edge = position.x;
    vec3 key = normalize(vec3(-.62,.8,.58));
    float diffuse = clamp(dot(key,N)*.65+.42,0.,1.);
    float rim = pow(1.-abs(N.z),2.)*max(.04,.64+.48*N.y);
    float sheen = pow(1.-abs(dot(dir,normalize(key+vec3(0.,0.,1.)))),4.);
    vec3 light = vec3(.31,.28,.34)+vec3(1.09,.98,.79)*diffuse;
    light += vec3(.14,.28,.42)*max(0.,N.x);
    vec3 wool=dye * strand.w * light * (.54+.69*t);
    wool += (dye+.22)*(.055*sheen+.46*rim)*(.20+.74*t);
    vec3 toLamp = lamp.xyz-point;
    wool += lamp.w * vec3(1.,.51,.19)*(dye+.095)*(.32+max(0.,dot(N,normalize(toLamp)))) / (1. + dot(toLamp,toLamp));
    pigment = wool;
  }
`;
const fragmentShader = `
  varying vec3 pigment;
  varying float edge;
  void main(){
    gl_FragColor=vec4(pigment*(1.-.24*edge*edge),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function grow(head, skin, p, eyes, detail) {
  const small = detail === 'low',
    medium = detail === 'medium';
  const r = mulberry32(p.rolls.fur ^ 0x92ad);
  const shag = p.fur === 2,
    curly = p.fur === 3;
  const length = shag ? 0.359 : curly ? 0.242 : 0.18;
  const layers = small ? 2 : medium ? 3 : curly ? 6 : 4;
  const count = small ? 1240 : medium ? 8000 : shag ? 36500 : 30000;
  const mesh = new T.InstancedBufferGeometry();
  const uv = [],
    idx = [];
  for (let i = 0; i <= layers; i++) {
    const t = i / layers,
      j = i * 2;
    uv.push(-1, t, 0, 1, t, 0);
    if (i) idx.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  mesh.setAttribute('position', new T.Float32BufferAttribute(uv, 3));
  mesh.setIndex(idx);
  // Weight triangle selection by area so the poles and square corners
  // have the same coverage as the cheeks.
  const { position, normal } = skin.attributes;
  const index = skin.index.array;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  const root = new T.Vector3(),
    n = new T.Vector3();
  const areas = new Float32Array(index.length / 3);
  let area = 0;
  for (let i = 0; i < areas.length; i++) {
    a.fromBufferAttribute(position, index[3 * i]);
    b.fromBufferAttribute(position, index[3 * i + 1]);
    c.fromBufferAttribute(position, index[3 * i + 2]);
    area += b.sub(a).cross(c.sub(a)).length();
    areas[i] = area;
  }
  const roots = new Float32Array(count * 3),
    normals = new Float32Array(count * 3);
  const direction = new Float32Array(count * 3),
    data = new Float32Array(count * 4);
  let used = 0,
    k = 0;
  for (let i = 0; i < count; i++) {
    const pick = (area * (i + r())) / count;
    while (k < areas.length - 1 && areas[k] < pick) k++;
    const u = Math.sqrt(r()),
      v = u * r();
    function sample(attribute, out) {
      out
        .fromBufferAttribute(attribute, index[3 * k])
        .multiplyScalar(1 - u)
        .addScaledVector(a.fromBufferAttribute(attribute, index[3 * k + 1]), u - v)
        .addScaledVector(b.fromBufferAttribute(attribute, index[3 * k + 2]), v);
    }
    sample(position, root);
    sample(normal, n);
    n.normalize();
    const { x, y, z } = root;
    // Trim around glass, embroidery and scarf. Shorten below the chin
    // to leave a clear line of contact with the floor.
    let trim = smooth(-1, -0.6, y / p.h);
    const top = smooth(0.44, 0.95, y / p.h);
    const crown = p.extras === 1 || p.extras === 3 || p.extras === 4;
    if (crown) trim *= 1 - 0.76 * top * (1 - smooth(0.2, 0.6, Math.abs(x)));
    if (p.id === 'monster' || p.id === 'cat' || p.id === 'bear')
      trim *= 1 - 0.74 * top * smooth(0.28, 0.64, Math.abs(x));
    if (p.stance === 'ball') trim *= smooth(-0.92, -0.42, y / p.h);
    if (p.stance === 'feet' && y < 0)
      trim *= 1 - 0.45 * smooth(0.67, 0.96, Math.abs(x)) * smooth(0, 0.35, -y);
    if (z > 0) {
      for (const eye of eyes)
        trim *= smooth(eye.r * 1.03, eye.r * 1.67 + 0.067, Math.hypot(x - eye.x, y - eye.y));
      trim *= smooth(0.32, 0.54, Math.hypot(x, (y + 0.331 * p.h) * 1.47));
      trim *= 0.29 + 0.71 * smooth(0.42, 0.85, Math.hypot(x, y / p.h));
      if (p.extras === 0 || p.stance === 'coat') trim *= smooth(-0.68, -0.46, y / p.h);
    } else {
      trim *= smooth(0.236, 0.392, Math.hypot(x + 0.204, (y - 0.085) * 1.26));
    }
    if (trim < 0.04 || n.lengthSq() < 0.5) continue;
    const wave = Math.sin(11 * x + 5 * y + 4 * z) + 0.61 * Math.sin(16 * y - 7 * z);
    const tuft = Math.sin(27 * x + 14 * y + 5 * z + 1.5 * wave) * Math.cos(22 * y - 13 * z);
    const len = length * trim * (0.69 + 0.45 * r() + 0.16 * wave + 0.19 * tuft) * (r() < 0.032 ? 1.32 : 1);
    root.addScaledVector(n, -0.009).toArray(roots, used * 3);
    n.toArray(normals, used * 3);
    const drape = shag ? 0.74 : 0.38;
    const side = 0.31 * wave + 0.27 * tuft + (r() - 0.5) * 0.51;
    const flow = a.set(
      side,
      -drape + 0.19 * tuft + (r() - 0.5) * 0.4,
      0.22 * Math.sin(7 * x + 11 * z) + (r() - 0.5) * 0.4,
    );
    flow
      .addScaledVector(n, -flow.dot(n))
      .addScaledVector(n, 0.74 + r() * 0.32)
      .toArray(direction, used * 3);
    const w = small ? 0.022 : medium ? 0.011 : 0.0061;
    data[4 * used] = 6.28 * r();
    data[4 * used + 1] = len;
    data[4 * used + 2] = w * (0.44 + r()) * (0.62 + 0.38 * trim);
    data[4 * used + 3] = (0.63 + 0.8 * r() + 0.12 * wave + 0.13 * tuft) * (r() < 0.037 ? 1.8 : 1);
    used++;
  }
  mesh.instanceCount = used;
  for (const [name, array, size] of [
    ['root', roots, 3],
    ['strandNormal', normals, 3],
    ['direction', direction, 3],
    ['strand', data, 4],
  ]) {
    mesh.setAttribute(name, new T.InstancedBufferAttribute(array.subarray(0, used * size), size));
  }
  mesh.boundingSphere = new T.Sphere(new T.Vector3(), 2.45);
  const uniforms = {
    dye: { value: new T.Color(p.base) },
    curl: { value: curly ? 0.294 : 0.064 },
    breeze: { value: new T.Vector4(0, 0, 0, 0) },
    brush: { value: new T.Vector3() },
    lamp: { value: new T.Vector4(0, 0, 0, 0) },
  };
  const mat = new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: T.DoubleSide });
  const fur = new T.Mesh(mesh, mat);
  fur.name = 'fur';
  fur.raycast = () => {};
  head.add(fur);
  mesh.addEventListener('dispose', () => mat.dispose());
  return { uniforms, length, mesh: fur };
}
