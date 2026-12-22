import { hex } from './kit.js';
import { names, plates, reading, side } from './stuff.js';

// The press. flat.js cuts everything out of flat colours and this prints on top, all of
// it at once: the grain of each stuff, its relief with the sun on it, and the shade, in
// dots. A canvas can do the same piece by piece, but Safari is very slow at it.

// What sinks is dark and what stands out is light: from which depth, to which one and how
// much, and then the same upwards. The last number is how much the slopes show.
const prints = {
  wood: [0.05, 0.3, 0.5, 0.06, 0.2, 0.22, 7.5],
  clay: [0.09, 0.2, 0.42, 0.07, 0.16, 0.34, 11],
  glaze: [0.1, 0.3, 0.75, 0.12, 0.5, 0.75, 2],
  knit: [0.02, 0.36, 0.62, 0.08, 0.3, 0.3, 7],
  cord: [0.03, 0.26, 0.7, 0.08, 0.26, 0.2, 26],
  plaster: [0.04, 0.2, 0.12, 0.04, 0.2, 0.15, 3.3],
};
const light = '#fffaeb',
  dark = '#1e143c';

// The shade thins out in steps. Each of them is the same piece, further into the sun, and
// how many of its dots are left there.
const steps = [
  [0, 0.94],
  [0.16, 0.84],
  [0.3, 0.7],
  [0.45, 0.52],
  [0.6, 0.34],
  [0.77, 0.18],
  [0.96, 0.07],
  [1.16, 0],
];

// First a plate, where red is shade, green is light and blue is dark.
const cutting = [
  `#version 300 es
  layout(location = 0) in vec4 a_where;
  layout(location = 1) in vec4 a_weave;
  layout(location = 2) in vec4 a_curl;
  layout(location = 3) in float a_stuff;
  uniform vec2 page, sun;
  uniform float far;
  out vec4 weave, curl;
  flat out int stuff;
  flat out float soft;
  void main() {
    weave = a_weave;
    curl = a_curl;
    stuff = int(a_stuff);
    soft = sign(a_where.w);
    vec2 at = (a_where.xy + sun * a_where.w * far) / page * 2. + vec2(-1, 1);
    // What has no size has no shade either.
    gl_Position = far > 0. && a_where.w == 0. ? vec4(2, 2, 2, 1) : vec4(at, a_where.z, 1);
  }`,
  `#version 300 es
  precision highp float;
  precision highp sampler2DArray;
  ${reading}
  in vec4 weave, curl;
  flat in int stuff;
  flat in float soft;
  uniform float far, cover, prints[${7 * names.length}];
  out vec4 plate;
  float over(int i, float x) {
    return prints[i + 2] * smoothstep(prints[i], prints[i + 1], x);
  }
  void main() {
    plate = vec4(cover * soft, 0, 0, 1);
    if (stuff < 0 || far > 0.) return;
    // It goes around what is round, so it gets narrower near the edge.
    vec2 off = clamp(curl.xy, -.97, .97);
    vec3 s = touch(weave.xy + curl.zw * (asin(off) - off), float(stuff), .8);
    int i = stuff * 7;
    float lean = -dot(s.xy, weave.zw) * prints[i + 6];
    plate.g = max(over(i + 3, s.z), .42 * clamp(lean - .03, 0., 1.));
    plate.b = max(over(i, -s.z), .6 * clamp(-lean - .03, 0., 1.));
  }`,
];

// Then the plate goes on the page.
const pressing = [
  `#version 300 es
  void main() {
    gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1);
  }`,
  `#version 300 es
  precision highp float;
  uniform sampler2D plate, noise;
  uniform vec3 night, dark, light;
  uniform float tooth, shade;
  out vec4 page;
  void lay(vec3 ink, float much) {
    page = vec4(ink * much, much) + page * (1. - much);
  }
  void main() {
    vec4 p = texelFetch(plate, ivec2(gl_FragCoord.xy), 0);
    float grain = texture(noise, gl_FragCoord.xy / tooth / 256.).r;
    page = vec4(0);
    lay(dark, p.b);
    lay(light, p.g);
    lay(night, shade * smoothstep(-.09, .09, p.r - .04 - grain));
  }`,
];

function compile(gl, sources) {
  const program = gl.createProgram();
  for (const [i, source] of sources.entries()) {
    const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
    console.error('Ink', ...gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader)));
  const all = { program };
  for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i--; ) {
    const { name } = gl.getActiveUniform(program, i);
    all[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
  }
  return all;
}

const stride = 13;
const everywhere = [-99, -99, 99, 99];

export function create(shade) {
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  // Without it nobody has any texture, but there still is somebody.
  if (!gl) return null;
  let data = new Float32Array(stride * 30000),
    count = 0,
    pieces = 0,
    started = true,
    scale = 1,
    left = 0,
    top = 0,
    box = everywhere,
    stuff,
    size,
    cut,
    press,
    sheet,
    flat,
    layers;

  function setup() {
    cut = compile(gl, cutting);
    gl.useProgram(cut.program);
    gl.uniform1i(cut.swatches, 0);
    gl.uniform1fv(
      cut.prints,
      names.flatMap((name) => prints[name]),
    );
    press = compile(gl, pressing);
    gl.useProgram(press.program);
    gl.uniform1i(press.plate, 1);
    gl.uniform1i(press.noise, 2);
    gl.uniform1f(press.shade, shade);
    for (const [name, ink] of Object.entries({ light, dark }))
      gl.uniform3fv(
        press[name],
        hex(ink).map((x) => x / 255),
      );

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
    gl.texImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      gl.RGBA8,
      side,
      side,
      names.length,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      plates(),
    );
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    const noise = Uint8Array.from({ length: 256 * 256 }, () => 256 * Math.random());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    for (const [at, n] of [4, 4, 4, 1].entries()) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, 4 * stride, 16 * at);
    }

    // The plate has soft edges, so it is four times as fine while it is being cut.
    sheet = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
    layers = [
      [gl.createRenderbuffer(), gl.RGBA8, gl.COLOR_ATTACHMENT0],
      [gl.createRenderbuffer(), gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT],
    ];
    for (const [layer, , place] of layers) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, layer);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, layer);
    }
    flat = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, flat);
    gl.activeTexture(gl.TEXTURE1);
    const plate = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, plate);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, plate, 0);
  }

  function resize(w, h) {
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [layer, format] of layers) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, layer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, w, h);
    }
  }

  setup();
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    setup();
    resize(canvas.width, canvas.height);
  });

  return {
    resize,
    // Where the next pieces are, how large, and what they cannot go out of.
    from(f = 1, x = 0, y = 0, limits = everywhere) {
      [scale, left, top, box] = [f, x, y, limits];
    },
    // A piece covers the ones before it. Its size is how far the shade gets into it.
    piece(name, much = 0) {
      stuff = names.indexOf(name);
      size = much * scale;
      pieces++;
      started = false;
    },
    // Its points go in a strip, from side to side: where they are, where they fall on the
    // swatch, which way the sun comes from there, how far they are from the middle of what
    // is round, and how much of the swatch goes around it.
    point(x, y, u = 0, v = 0, a = 0, b = 0, s = 0, t = 0, across = 0, along = 0) {
      if ((count + 3) * stride > data.length) {
        const more = new Float32Array(data.length * 2);
        more.set(data);
        data = more;
      }
      const again = !started && count > 0;
      // Two points more that nobody sees join one strip to the next.
      if (again) data.copyWithin(count * stride, (count - 1) * stride, count++ * stride);
      for (let i = again ? 2 : 1; i--; ) {
        let o = count++ * stride;
        data[o++] = Math.min(box[2], Math.max(box[0], scale * x + left));
        data[o++] = Math.min(box[3], Math.max(box[1], scale * y + top));
        data[o++] = pieces / 4096 - 1;
        data[o++] = size;
        data[o++] = u;
        data[o++] = v;
        data[o++] = a;
        data[o++] = b;
        data[o++] = s;
        data[o++] = t;
        data[o++] = across;
        data[o++] = along;
        data[o] = stuff;
      }
      started = true;
    },
    print({ w, h, sun, night, tooth }) {
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * stride), gl.STREAM_DRAW);
      gl.useProgram(cut.program);
      gl.uniform2f(cut.page, w, h);
      gl.uniform2f(cut.sun, ...sun);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.ALWAYS);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const [far, cover] of steps) {
        gl.uniform1f(cut.far, far);
        gl.uniform1f(cut.cover, cover);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
        // From now on, only the shade, and only where that same piece can be seen.
        gl.depthFunc(gl.EQUAL);
        gl.colorMask(true, false, false, false);
      }
      gl.colorMask(true, true, true, true);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat);
      const { width, height } = canvas;
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(press.program);
      gl.uniform1f(press.tooth, tooth);
      gl.uniform3fv(
        press.night,
        hex(night).map((x) => x / 255),
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      count = pieces = 0;
      return canvas;
    },
  };
}
