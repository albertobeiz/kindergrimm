// Static marks are baked at the scale at which they will be seen. Faces,
// wings and gestures stay separate so the simulation can move them freely.
'use strict';
window.Pencil = (() => {
  const TAU = Math.PI * 2;
  const ink = '#201e1c';
  const ivory = '#fffbed';
  function random(seed) {
    return function () {
      let x = (seed = (seed + 0x6d2b79f5) | 0);
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function sheet(w, h = w) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w);
    canvas.height = Math.ceil(h);
    // Bake the little off-screen drawings in software. Upload just the finished cutouts.
    const c = canvas.getContext('2d', { willReadFrequently: true });
    c.lineCap = c.lineJoin = 'round';
    return c;
  }
  function line(c, points, width, color) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function dot(c, x, y, rx, ry, col, angle = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, 0, TAU);
    c.fillStyle = col;
    c.fill();
  }
  function rough(r, x, y, rx, ry, noise = 0.025, squareness = 1, taper = 0) {
    const p = new Path2D(),
      phase = r() * TAU;
    const power = (n) => Math.sign(n) * Math.abs(n) ** squareness;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU;
      const d =
        1 + noise * (0.67 * Math.sin(3 * a + phase) + 0.35 * Math.cos(5 * a + 2 * phase) + 0.5 * r() - 0.25);
      p.lineTo(x + rx * power(Math.cos(a)) * d * (1 + taper * Math.sin(a)), y + ry * power(Math.sin(a)) * d);
    }
    p.closePath();
    return p;
  }
  function stroke(c, p, width, color) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(p);
  }

  // Paper fibres, pigment and dust. A small repeated tile costs no per-frame readback.
  function grain(isPaper) {
    const c = sheet(512),
      r = random(isPaper ? 98 : 3450);
    const im = c.createImageData(512, 512);
    for (let i = 0; i < im.data.length; i += 4) {
      const a = r(),
        b = r(),
        v = isPaper ? 239 : 202;
      const n = (a + b - 1) * (isPaper ? 25 : 115) - (r() < 0.012 ? r() * 65 : 0);
      im.data[i] = v + n + 6;
      im.data[i + 1] = v + n + 1;
      im.data[i + 2] = v + n - (isPaper ? 11 : 7);
      im.data[i + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    for (let i = 0; i < 4800; i++) {
      const x = r() * 512,
        y = r() * 512,
        l = (r() - 0.5) * (isPaper ? 16 : 42);
      const angle = isPaper ? r() * TAU : 0.3 * (r() - 0.5);
      line(
        c,
        [x, y, x + l * 0.4, y + angle * l * 0.42 + 0.35, x + l, y + angle * l],
        0.3 + r() * 1.25,
        r() < 0.6 ? (isPaper ? '#75593413' : '#221f1b3a') : isPaper ? '#ffffff65' : '#ffffff98',
      );
    }
    return c.canvas;
  }
  const paper = grain(true),
    tooth = grain(false);
  function background(w, h) {
    const c = sheet(w, h),
      r = random(101);
    c.fillStyle = c.createPattern(paper, 'repeat');
    c.fillRect(0, 0, w, h);
    const grad = c.createRadialGradient(w * 0.49, h * 0.46, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.54);
    grad.addColorStop(0, '#fffae966');
    grad.addColorStop(0.64, '#dacdab12');
    grad.addColorStop(1, '#65583e38');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 680; i++) {
      const x = w * r(),
        y = h * r();
      dot(c, x, y, 0.3 + r() ** 4 * 1.6, 0.2 + r() * 0.86, '#49372440', r() * TAU);
    }
    return c.canvas;
  }

  // A stroke tapers on its way out and occasionally leaves a fine second line.
  function scratch(c, r, x, y, u, v, size, color) {
    const dx = u - x,
      dy = v - y,
      length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length,
      ny = dx / length;
    const drift = (r() - 0.5) * Math.min(3, length * 0.24);
    const midX = x + dx * 0.53 + nx * drift,
      midY = y + dy * 0.53 + ny * drift;
    c.beginPath();
    c.moveTo(x - nx * size * 0.3, y - ny * size * 0.3);
    c.quadraticCurveTo(midX - nx * size, midY - ny * size, u, v);
    c.quadraticCurveTo(
      midX + nx * size * 0.48,
      midY + ny * size * 0.48,
      x + nx * size * 0.44,
      y + ny * size * 0.44,
    );
    c.fillStyle = color;
    c.fill();
    if (r() < 0.32)
      line(c, [x + nx, y + ny, midX + nx, midY + ny, u + nx * 0.65, v + ny * 0.65], size * 0.25, color);
  }

  // Cut tiny flecks out of dense pencil marks. Bound to the local drawing,
  // the grain follows the subject while the paper beneath it stays still.
  const graphite = (() => {
    const c = sheet(512),
      r = random(1019),
      im = c.createImageData(512, 512);
    for (let i = 0; i < im.data.length; i += 4) {
      const light = r() > 0.54;
      const n = light ? 240 : 14;
      im.data[i] = n + 5;
      im.data[i + 1] = n;
      im.data[i + 2] = n - 8;
      im.data[i + 3] = (light ? 54 : 69) * r() ** 3;
    }
    c.putImageData(im, 0, 0);
    for (let i = 0; i < 4900; i++) {
      const x = r() * 512,
        y = r() * 512;
      scratch(
        c,
        r,
        x,
        y,
        x + 2 + r() ** 3 * 40,
        y - 1 - r() * 9,
        0.6 + r() * 2,
        r() > 0.63 ? '#fff5df38' : '#221d1875',
      );
    }
    return c.canvas;
  })();

  function rub(c, x, y, w, h, opacity = 1) {
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = opacity;
    c.drawImage(graphite, x, y, w, h);
    c.restore();
  }

  function ground() {
    const c = sheet(1200, 152),
      r = random(101);
    c.scale(6, 6);
    c.translate(100, 10);
    for (let pass = 0; pass < 4; pass++) {
      let x = -93 + r() * 15,
        y = r() - 0.5;
      while (x < 82) {
        const to = x + 4 + r() * 22,
          z = (r() - 0.5) * 0.8;
        scratch(c, r, x, y, to, z, r() * 0.58 + 0.13, pass === 0 ? '#372b20ba' : '#35281d65');
        if (r() < 0.42) {
          const end = 2 + r() ** 3 * 8;
          scratch(c, r, x + 0.2, y, x + end * 0.36, end, 0.15 + r() * 0.48, '#34271c80');
        }
        x = to - r() * 3;
        y = z;
      }
    }
    for (let i = 0; i < 135; i++) {
      const x = (r() - 0.5) * 96,
        falloff = 1 - Math.abs(x) / 55;
      const y = (r() - 0.5) * 7.5 * falloff;
      scratch(c, r, x, y, x + r() * 14, y - 0.3 - r(), r() * 0.87, '#281e1754');
    }
    for (let i = 0; i < 200; i++) {
      const x = (r() - 0.5) * 175,
        y = r() ** 3 * 9 - 1;
      dot(c, x, y, 0.08 + r() * 0.24, 0.08 + r() * 0.21, '#2f241947');
    }
    return c.canvas;
  }

  // Add small washes of muted pigment above the loose hairs.
  function detail(c, a) {
    const color = a.accent,
      white = '#e1d6ba',
      r = random(a.extraSeed);
    const patch = (d, fill, w = 1.6) => {
      const p = new Path2D(d);
      if (fill) {
        c.fillStyle = fill;
        c.fill(p);
      }
      stroke(c, p, w, ink);
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(r() * 2.4 - 1.2, r() * 2.8 - 1.4);
        stroke(c, p, 0.18 + r() * 0.44, '#302820b4');
        c.restore();
      }
    };
    c.save();
    c.scale(a.mirror, 1);
    switch (a.kind) {
      case 'mend':
      case 'crack': {
        const thread = a.light ? '#251f1e' : '#f3dbad';
        const seam = [-37, -25, -29, -24, -23, -29, -13, -31, -9, -38, 0, -41, 3, -47];
        line(c, seam, 1, thread);
        for (let i = 2; i < seam.length - 1; i += 2) {
          const x = seam[i],
            y = seam[i + 1];
          if (a.kind === 'mend') {
            line(c, [x - 2, y - 3, x + 1, y + 2 + r() * 2], 1.3, thread);
            dot(c, x - 2, y - 3, 1, 0.9, thread);
          } else {
            const sign = r() < 0.5 ? 1 : -1;
            line(c, [x, y, x + 1, y + 5 * sign, x + 6, y + 9 * sign], 0.5, thread);
          }
        }
        if (a.kind === 'mend') {
          c.rotate(-0.43);
          patch('M-42 2 L-39 -8 -25 -5 -27 4Z', '#d4b28e', 0.59);
          for (let j = 0; j < 4; j++) dot(c, -37 + j * 3, -2, 0.56, 0.52, ink);
        }
        break;
      }
      case 'wilt':
        stroke(c, new Path2D('M0 -42 Q-4 -80 18 -72 Q28 -69 27 -62'), 1.4, ink);
        patch('M1 -55 Q-13 -50 -17 -65 Q-4 -67 1 -55Z', '#728562', 0.86);
        patch('M22 -61 Q28 -70 34 -60 L37 -52 32 -54 30 -49 27 -54 21 -49Z', '#953830', 0.94);
        line(c, [27, -53, 28, -47], 1, ink);
        dot(c, 28, -47, 1.23, 1.34, '#c89a43');
        break;
      case 'beanie':
        c.rotate(0.17);
        patch('M-32 -41 Q-27 -69 -3 -69 Q21 -71 30 -42 Z', color);
        for (let i = -3; i <= 3; i++) line(c, [i * 5 - 2, -63, i * 8, -44], 1.2, '#23190750');
        patch('M-35 -49 Q-9 -57 32 -49 L34 -36 Q6 -40 -34 -35Z', color);
        for (let i = -31; i < 32; i += 3)
          line(c, [i, -47 - i * i * -0.002, i + 0.4, -41 + i * i * 0.003], 1.3, '#fff6de83');
        dot(c, -3, -72, 8, 7, ink);
        dot(c, -3, -72, 6.6, 5.6, white);
        break;
      case 'flower':
        c.translate(-30, -37);
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4);
          dot(c, 0, -10, 5.5, 9, ink);
          dot(c, 0, -10, 4.2, 7.7, white);
        }
        dot(c, 0, 0, 7, 7, ink);
        dot(c, 0, 0, 5.6, 5.6, '#ad8049');
        break;
      case 'twig':
        for (const d of [-1, 1]) {
          c.save();
          c.scale(d, 1);
          const branch = (x, y, u, v, size) => {
            for (let i = 0; i < 5; i++)
              scratch(c, r, x + r() * 2, y + r() * 2, u + r() * 3, v + r() * 3, i === 0 ? size : 0.55, ink);
          };
          const tip = -79 + r() * 11;
          branch(20, -36, 36, -57, 4.5);
          branch(33, -54, 31, tip - 4, 2.7);
          branch(32, -55, 46, tip + 8, 2.7);
          branch(42, tip + 11, 44, tip - 3, 1.75);
          branch(42, tip + 11, 53, tip + 4, 1.65);
          branch(32, -63, 23, tip + 4, 1.6);
          c.restore();
        }
        break;
      case 'muffs':
        stroke(c, new Path2D('M-54 2 C-59 -81 58 -81 54 2'), 6, ink);
        stroke(c, new Path2D('M-54 2 C-59 -81 58 -81 54 2'), 2.3, color);
        for (const d of [-1, 1]) {
          dot(c, 52 * d, -3, 11.8, 21, ink);
          dot(c, 54 * d, -4, 8.4, 17, color);
          line(c, [56 * d, -15, 59 * d, -8, 59 * d, 2], 1.5, '#fff9e591');
        }
        break;
      case 'witch':
        c.rotate(-0.16);
        patch('M-23 -43 Q-5 -66 -9 -78 L-21 -81 Q-5 -93 5 -76 L21 -45Z', '#403a33');
        line(c, [-15, -54, 0, -50, 17, -53], 4, color);
        patch('M-37 -45 Q-22 -50 39 -44 Q16 -38 -37 -42Z', '#39342c');
        break;
      case 'beret':
        c.rotate(0.23);
        patch('M-31 -41 C-55 -62 13 -77 33 -53 Q40 -47 26 -41 Q4 -46 -31 -41Z', color);
        line(c, [-8, -62, -6, -68, -3, -69], 3, ink);
        stroke(c, new Path2D('M-31 -42 Q-4 -48 27 -42'), 4, ink);
        break;
      case 'boat':
        c.rotate(-0.12);
        patch('M-24 -47 L0 -69 27 -47Z', white);
        patch('M-23 -40 L-31 -54 0 -49 30 -56 21 -40Z', white);
        line(c, [0, -68, 0, -50, -11, -40], 1.3, ink);
        patch('M0 -68 L0 -80 13 -75Z', color, 1.1);
        break;
      case 'antenna':
        for (const d of [-1, 1]) {
          const x = d * (18 + r() * 12),
            y = -70 + r() * 10;
          line(c, [d * 9, -37, d * 15, -58, x, y], 1.9, ink);
          dot(c, x, y, 6, 6, ink);
          dot(c, x, y, 4.4, 4.4, color);
          dot(c, x - 1, y - 2, 1.5, 1.5, white);
        }
        break;
      case 'rags':
        c.rotate(0.28);
        patch('M-39 -38 Q-7 -61 37 -41 L34 -33 Q-3 -46 -38 -34Z', '#cdbb9c');
        for (let i = 0; i < 7; i++)
          scratch(c, r, -26 + r() * 22, -50 + r() * 7, 4 + r() * 29, -35 - r() * 6, 0.66, '#63513fbd');
        for (let i = 0; i < 4; i++) line(c, [i * 3, -48 + i * 0.34, i * 3 - 3, -42 + i * 0.38], 0.82, ink);
        break;
      case 'hat':
        c.rotate(-0.21);
        patch('M-16 -44 L-19 -73 17 -71 14 -43Z', ink);
        line(c, [-15, -54, 0, -52, 14, -53], 6, color);
        dot(c, 0, -44, 27, 6, ink);
        line(c, [-14, -69, -12, -59], 1.7, '#fff7dd69');
        break;
      case 'halo':
        c.rotate(0.13);
        c.beginPath();
        c.ellipse(0, -69, 24, 5.8, 0, 0, TAU);
        c.lineWidth = 5;
        c.strokeStyle = ink;
        c.stroke();
        c.lineWidth = 2.8;
        c.strokeStyle = '#bc9858';
        c.stroke();
        break;
      case 'plume':
        c.rotate(0.25);
        patch('M0 -43 C-2 -67 15 -80 22 -75 Q30 -52 0 -43Z', color);
        line(c, [-2, -40, 9, -59, 18, -70], 1.35, ink);
        for (let i = 0; i < 4; i++) line(c, [i * 2 + 5, -52 - i * 3, i * 2 + 13, -53 - i * 3], 1, ink);
        break;
    }
    c.restore();
  }

  // Let the fringe follow the actual skull, including narrow brows and flat tops.
  function hair(c, a, outline) {
    const pencil = new Sketch(c, random(a.extraSeed));
    const pageboy = a.kind === 'bob',
      plaits = a.kind === 'plaits';
    const hairColor = [
      [47, 40, 38],
      [127, 63, 38],
      [39, 34, 41],
      [95, 78, 56],
      [57, 63, 74],
    ][pencil.ri(0, 4)];
    if (plaits || pageboy) {
      for (const d of [-1, 1]) {
        const end = outline[d === 1 ? 79 : 41][0];
        const pin = d * Math.max(129, Math.abs(end));
        if (pageboy) {
          const sides = [
            [pin * 0.83, -79],
            [pin * 1.12, -29],
            [pin * 1.13, 71],
            [pin * 1.22, 107],
            [pin * 0.87, 111],
            [pin * 0.83, 62],
          ];
          pencil.setInk(hairColor);
          pencil.inkFill(sides, 1);
          pencil.setInk(null);
          pencil.broken(sides, 4, { ghost: true });
          pencil.hatchFill(sides, 6, -1.52, 0.62, 2);
        } else {
          for (let i = 0; i < 6; i++) {
            const x = pin + d * 9 * Math.sin(i * 0.72),
              y = i * 25 - 22;
            const plait = pencil.blobPts(x, y, 16, 24, (i % 2 ? 0.54 : -0.54) * d, 0.32);
            pencil.setInk(hairColor);
            pencil.inkFill(plait, 1);
            pencil.setInk(null);
            pencil.stroke(plait, 5, { ghost: true });
            pencil.sline(
              [
                [x - 8 * d, y - 13],
                [x + d * 8, y + 13],
              ],
              2,
              0.4,
              pencil.paperA(0.54),
            );
          }
          pencil.setInk([161, 47, 37]);
          pencil.inkFill(
            [
              [pin - 17, 95],
              [pin + 16, 101],
              [pin + 12, 136],
              [pin - 4, 120],
              [pin - 20, 133],
            ],
            1,
          );
        }
      }
    }
    const front = outline.slice(41, 80).map(([x, y]) => [x * 1.06, y * 1.045 - 7]);
    front.push([118, -65]);
    const angle = pencil.jr(-0.14, 0.14);
    for (let i = 0; i < 9; i++) {
      const x = 106 - i * 25;
      front.push([x, -81 + x * angle], [x - 8, -74 + x * angle + pencil.jr(1, 19)]);
    }
    front.push([-123, -53], front[0]);
    pencil.setInk(hairColor);
    pencil.inkFill(front, 1);
    pencil.setInk(null);
    if (!a.crowd) pencil.pencilFill(front, 0.59);
    pencil.broken(front, 5, { ghost: true });
    pencil.sline(front, 1.63, 0.93);
    c.save();
    pencil.poly(front, true);
    c.clip();
    for (let j = 0; j < 44; j++) {
      const x = pencil.jr(-154, 136);
      pencil.sline(
        [
          [x - 10, -155],
          [x, -115],
          [x + 10, -51],
        ],
        pencil.jr(1, 4),
        0.6,
        pencil.paperA(pencil.jr(0.04, 0.31)),
      );
    }
    c.restore();
    if (plaits) {
      for (const d of [-1, 1]) {
        const x = d * 107;
        pencil.setInk([165, 55, 43]);
        pencil.inkFill(
          [
            [x, -94],
            [x - 24, -117],
            [x - 29, -83],
            [x + 24, -118],
            [x + 19, -85],
          ],
          0.94,
        );
      }
    }
  }

  // Work at the original 300-unit pencil scale and centre the polygon on
  // the head. Shape, pigment, and coat marks have independent seeds.
  function paintCoat(c, a, depth) {
    const shape = new Sketch(c, random(a.shapeSeed));
    const color = new Sketch(c, random(a.colorSeed));
    const pen = new Sketch(c, random(a.seed));
    const { coat, crowd, light, pigment } = a;
    const power = (n) => Math.sign(n) * Math.abs(n) ** a.squareness;
    const phase = shape.jr(0, TAU);
    const outline = [];
    for (let i = 0; i < 80; i++) {
      const t = (i * TAU) / 80;
      const wobble =
        1 + 0.027 * Math.sin(t * 3 + phase) + 0.012 * Math.cos(t * 7 - 2 * phase) + shape.jr(-0.009, 0.009);
      outline.push([
        147 * power(Math.cos(t)) * wobble * (1 + a.taper * Math.sin(t)),
        141 * power(Math.sin(t)) * wobble,
      ]);
    }
    const contour = [...outline, outline[0], outline[1]];
    const dry = pen.chance(0.48);
    c.save();
    c.scale(1 / 3, 1 / 3);
    shape.paperFill(outline);
    const wash = color.offsetShape(outline, color.jr(0.977, 1.016), color.jr(-4, 4), color.jr(-5, 5), 0.96);
    color.setInk(pigment);
    color.inkFill(wash, light ? 0.48 : 0.88);
    color.washFill(wash, pigment, {
      alpha: light ? 0.18 : 0.245,
      layers: crowd ? 2 : 3,
      bleed: 1.55,
      blooms: light && !crowd,
    });
    // A trace of the original paper on the back rows, like a plate drying out.
    if (crowd) {
      shape.setInk([228, 221, 202]);
      shape.inkFill(outline, 0.15 * (1 - depth));
      shape.setInk(null);
    }
    const umber = pen.colMix(pigment, 0.57);
    const highlight = pigment.map((v, i) => Math.round(v * 0.39 + [250, 231, 201][i] * 0.61));
    c.save();
    shape.poly(outline, true);
    c.clip();
    // Build the markings out of the same colour as the face.
    pen.setInk(umber);
    switch (coat) {
      case 'patch': {
        const patches = [
          pen.blobPts(81, -58, 86, 94, 0.12, 0.65),
          pen.blobPts(-104, 118, 92, 70, -0.34, 0.83),
        ];
        for (const patch of patches) {
          pen.setInk(highlight);
          pen.inkFill(patch, 0.88);
          pen.setInk(umber);
          pen.broken(patch, 2.4, { alpha: 0.46, ghost: true });
        }
        break;
      }
      case 'dapple':
        for (let i = 0; i < 49; i++) {
          const t = pen.jr(0, TAU),
            d = pen.jr(0.65, 1.1),
            sz = pen.jr(4, 21);
          pen.setInk(pen.chance(0.55) ? umber : highlight);
          pen.inkFill(
            pen.blobPts(Math.cos(t) * 143 * d, Math.sin(t) * 129 * d, sz, sz * 0.74),
            pen.jr(0.36, 0.8),
          );
        }
        break;
      case 'striped':
        for (let i = -3; i <= 3; i++) {
          const x = i * 41;
          pen.inkFill(
            [
              [x - 22, -155],
              [x * 0.86, -94 + pen.jr(-14, 28)],
              [x + 14, -155],
            ],
            0.78,
          );
        }
        for (const d of [-1, 1])
          for (let j = 0; j < 3; j++)
            pen.inkFill(
              [
                [d * 165, 2 + j * 28],
                [d * pen.jr(94, 117), 20 + j * 29],
                [d * 160, 39 + j * 30],
              ],
              0.84,
            );
        break;
      case 'snow':
        pen.setInk([254, 247, 224]);
        pen.inkFill(pen.blobPts(-15, -121, 190, 52, 0.1, 0.56), 0.81);
        for (let i = 0; i < 74; i++) {
          const radius = pen.jr(0.8, 5.3);
          pen.inkFill(pen.blobPts(pen.jr(-151, 151), pen.jr(-132, 138), radius, radius), pen.jr(0.48, 0.97));
        }
        break;
      case 'salt':
        for (let i = 0; i < (crowd ? 160 : 450); i++) {
          const x = pen.jr(-150, 150),
            y = pen.jr(-150, 150);
          dot(c, x, y, pen.jr(0.7, 3.8), pen.jr(1, 2.6), pen.chance(0.46) ? '#fff5cca6' : '#23181785');
        }
        break;
      case 'charcoal': {
        // Broad strokes leave the paper visible between them.
        for (let j = -7; j <= 7; j++) {
          const y = j * 26;
          pen.stroke(
            [
              [-170, y + 45],
              [0, y + 3],
              [170, y - 50],
            ],
            pen.jr(12, 33),
            { alpha: pen.jr(0.32, 0.68), amp: 5 },
          );
        }
        break;
      }
    }
    // A cool crescent in the shadow of the chin, warmer reflected light on top.
    const chin = [
      [-162, -76],
      [-139, 27],
      [-110, 71],
      [-59, 100],
      [12, 114],
      [109, 87],
      [161, 20],
      [160, 180],
      [-170, 178],
    ];
    pen.setInk([37, 27, 42]);
    pen.inkFill(chin, light ? 0.15 : 0.34);
    if (!crowd) pen.hatchFill(chin, 4, -1.23, 0.38, 1.48);
    pen.setInk([253, 236, 191]);
    pen.inkFill(pen.blobPts(38, -136, 145, 40, 0.15, 0.65), 0.14);
    pen.setInk(light ? umber : [250, 230, 202]);
    if (!crowd) {
      if (dry) pen.scribbleFill(outline, pen.jr(3.2, 5.4), light ? 0.25 : 0.14);
      else
        pen.hatchFill(outline, pen.jr(5.5, 9), pen.jr(-1.32, -0.54), light ? 0.28 : 0.19, pen.jr(1.35, 2.6));
    } else {
      for (let j = 0; j < 28; j++) {
        const y = j * 11 - 154;
        line(c, [-160, y + 38, 160, y - 15], pen.jr(1, 3), pen.inkA(0.22));
      }
    }
    c.restore();
    // Leave a few deliberately missing pieces of the silhouette, like the
    // old skull drawing. Most of the weight collects at the jaw.
    const start = shape.ri(44, 59);
    const edge = contour.slice(start, 80).concat(contour.slice(0, start - 1));
    shape.broken(edge, shape.jr(5.2, 8.5), { alpha: 0.94, ghost: true, over: 6, taper: 0.13 });
    shape.stroke(contour.slice(1, 39), shape.jr(6, 14), { alpha: 0.59, amp: 4, ghost: true });
    shape.sline(contour, 1.65, 0.68);
    if (!crowd) {
      shape.sline(shape.offsetShape(contour, 1.027, shape.jr(-4, 4), 0, 1.8), 1.1, 0.29);
      if (shape.chance(0.42)) {
        shape.sline(
          [
            [-161, -31],
            [-76, -36],
            [31, -33],
            [155, -24],
          ],
          1,
          0.12,
        );
        shape.sline(
          [
            [12, -163],
            [5, -68],
            [0, 30],
            [-2, 158],
          ],
          1.3,
          0.14,
        );
      }
    }
    // Three fluffy coats. The others let the broken pencil contour show.
    const spiky = coat === 'spiky',
      long = coat === 'shag',
      curly = coat === 'curls';
    const hairs = spiky ? 164 : long ? 116 : curly ? 73 : 0;
    if (long || spiky) a.fur = [];
    for (let i = 0; i < hairs; i++) {
      const idx = pen.ri(0, 79);
      const [x, y] = outline[idx],
        [u, v] = outline[(idx + 1) % 80];
      const length = Math.hypot(u - x, v - y) || 1,
        nx = (v - y) / length,
        ny = (x - u) / length;
      const f = pen.jr(-0.6, 0.6) * length;
      const px = x - ny * f,
        py = y + nx * f;
      const size = pen.jr(5, spiky ? 47 : 29);
      const drift = pen.jr(-22, 24);
      const endX = px + nx * size - ny * drift;
      const endY = Math.min(a.ball ? 143 : 187, py + ny * size + nx * drift + (long ? 25 : 0));
      pen.setInk(pen.chance(0.44) ? [36, 27, 29] : pen.chance(0.2) ? highlight : umber);
      if (curly) {
        const radius = pen.jr(5, 14),
          cy = Math.min(py, a.ball ? 144 - radius : 155);
        const ring = Array.from({ length: 16 }, (_, j) => [
          px + Math.cos(j * 0.385) * radius,
          cy + Math.sin(j * 0.385) * radius,
        ]);
        pen.sline(ring, pen.jr(2, 5), 0.68);
      } else {
        const points = [
          [px - nx * 15, py - ny * 15],
          [px + nx * 7, Math.min(a.ball ? 143 : 187, py + ny * 7)],
          [endX, endY],
        ];
        if (long)
          points.splice(2, 0, [
            px + nx * 19 - ny * drift * 0.7,
            Math.min(a.ball ? 143 : 187, py + ny * 14 + nx * drift * 0.6),
          ]);
        if (i % (crowd ? 11 : 4) === 0) a.fur.push([px / 3, py / 3, endX / 3, endY / 3]);
        if (crowd) line(c, points.flat(), pen.jr(2, 5.5), pen.inkA(0.86));
        else {
          pen.stroke(points, pen.jr(2.7, 7), { amp: 2.5, alpha: 0.96 });
          pen.sline(points, pen.jr(0.95, 2.65), 0.74);
        }
      }
    }
    c.restore();
    return outline;
  }
  // Four registrations of the same outline. The paper and the washes stay
  // put while short portions of the graphite line are drawn again on twos.
  function redraw(a, outline) {
    const marks = random(a.shapeSeed ^ 0x94a1);
    const pieces = Array.from({ length: a.crowd ? 5 : 14 }, () => ({
      start: Math.floor(marks() * 80),
      count: 3 + Math.floor(marks() * 9),
      offset: (marks() - 0.44) * 2.9,
    }));
    return Array.from({ length: 4 }, (_, i) => {
      const r = random(a.seed + i * 391);
      const ink = new Path2D(),
        light = new Path2D();
      for (const { start, count, offset } of pieces) {
        const path = offset < -0.38 ? light : ink;
        for (let j = 0; j < count; j++) {
          const [x, y] = outline[(start + j) % 80];
          const scale = (1 + (offset + r() * 1.25 - 0.625) / 48) / 3;
          if (!j) path.moveTo(x * scale, y * scale);
          else path.lineTo(x * scale, y * scale);
          if (!a.crowd && j % 3 === 1) {
            path.moveTo(x * scale - 1, y * scale + 1);
            path.lineTo(x * scale + 1.6, y * scale - 2 * r());
            path.moveTo(x * scale, y * scale);
          }
        }
      }
      return { ink, light };
    });
  }

  // Each slip of paper has its own hinge. Crop to the part that moves.
  function layer(s, list, bounds, pinX, pinY, weight, side = 0) {
    const [x, y, w, h] = bounds;
    const c = sheet(w * s, h * s);
    c.scale(c.canvas.width / w, c.canvas.height / h);
    c.translate(-x, -y);
    list.push({ image: c.canvas, bounds, pinX, pinY, weight, side });
    return c;
  }
  function portrait(a, pixels, depth) {
    const r = random(a.extraSeed);
    const s = Math.max(0.56, Math.min(8, pixels / 100));
    const head = sheet(138 * s, 184 * s);
    head.scale(s, s);
    head.translate(69, 109);
    a.back = [];
    a.front = [];
    let c = head;
    const base = 'rgb(' + a.pigment.join(',') + ')',
      rim = ink;
    function nib(x, y, u, v, size, color = base) {
      scratch(c, r, x, y, u, v, size, color);
    }
    function solid(points, fill = base) {
      const p = new Path2D();
      for (let i = 0; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]);
      p.closePath();
      c.fillStyle = fill;
      c.fill(p);
      stroke(c, p, 1.1, rim);
      c.save();
      c.translate(0.75, -0.56);
      stroke(c, p, 0.47, '#413426b0');
      c.restore();
    }
    if (a.kind === 'bear' || a.kind === 'flop') {
      for (const d of [-1, 1]) {
        const bear = a.kind === 'bear';
        c = layer(s, a.back, [d < 0 ? -70 : 8, -56, 62, 81], d * 30, -30, bear ? 0.84 : 1.38, d);
        if (!bear) {
          c.translate(5 * d, 6);
          c.rotate(-d * 0.13);
        }
        dot(c, 38 * d, bear ? -33 : -18, bear ? 15 : 13, bear ? 15 : 28, rim, -d * 0.61);
        dot(c, 38 * d, bear ? -33 : -18, bear ? 13 : 11, bear ? 13 : 26, base, -d * 0.61);
        dot(c, 38 * d, bear ? -33 : -18, bear ? 8 : 6, bear ? 8 : 21, '#be8478', -d * 0.61);
      }
    } else if (a.kind === 'cat' || a.kind === 'horn') {
      for (const side of [-1, 1]) {
        c = layer(
          s,
          a.back,
          [side < 0 ? -55 : 0, -70, 55, 61],
          side * 28,
          -31,
          a.kind === 'cat' ? 0.74 : 0.22,
          side,
        );
        const end = (31 + r() * 12) * side,
          top = -51 - r() * 12;
        solid([side * 43, -13, end, top, side * 12, -35]);
        if (a.kind === 'cat') solid([side * 38, -29, end * 0.97, top + 7, side * 25, -35], '#d69a82');
        else
          for (let j = 0; j < 3; j++)
            nib(end - side * (4 + j * 3), top + 9 + j * 5, end, top + 12 + j * 4, 1, '#f5eed895');
      }
    } else if (a.kind === 'bunny') {
      for (const side of [-1, 1]) {
        c = layer(s, a.back, [side < 0 ? -71 : -2, -99, 73, 81], side * 20, -34, 1.05, side);
        c.save();
        c.translate(side * 20, -34);
        c.rotate(side * (0.15 + r() * 0.52));
        const l = 23 + r() * 10,
          p = rough(r, 0, -l * 0.66, 7 + r() * 3, l, 0.067);
        c.fillStyle = base;
        c.fill(p);
        stroke(c, p, 1.6, rim);
        for (let i = 0; i < 6; i++) nib(r() * 6 - 4, -l * 0.19, r() * 5 - 3, -l * 1.46, 1, '#f5eede44');
        c.restore();
      }
    } else if (a.kind === 'sprout') {
      c = layer(s, a.back, [-31, -82, 62, 54], 0, -41, 1.3);
      const tip = r() * 12 - 6;
      line(c, [0, -33, -1.7, -47, -0.5, -50, tip + 1.4, -64], 1.45, rim);
      nib(2, -45, tip, -68, 1.34, rim);
      for (const side of [-1, 1]) {
        c.save();
        c.translate(tip, -63);
        c.scale(side, 1);
        c.rotate(side * 0.17);
        const leaf = new Path2D('M0 0 Q1 -13 18 -12 Q13 1 0 0Z');
        c.fillStyle = side < 0 ? '#88954e' : '#758439';
        c.fill(leaf);
        stroke(c, leaf, 0.92, '#221a13');
        nib(-0.5, 1, 16, -10, 1.1, rim);
        for (let i = 0; i < 5; i++) {
          nib(2 + i * 2, -1 - i * 1.35, 5 + i * 2, -9 - i * 0.5, 0.4, '#352e1dbb');
          nib(2 + i * 2, -1 - i * 1.35, 6 + i * 2, -2 - i * 0.57, 0.32, rim);
        }
        c.translate(-0.33, 0.55);
        stroke(c, leaf, 0.36, '#221a138e');
        c.restore();
      }
    } else if (a.kind === 'curl') {
      c = layer(s, a.back, [-23, -84, 46, 54], 0, -42, 1.4);
      const p = new Path2D('M-3 -38 Q-16 -76 5 -72 C23 -69 12 -51 5 -58 Q1 -62 6 -64');
      stroke(c, p, 1.9, rim);
    } else if (a.kind === 'crown') {
      c = layer(s, a.back, [-20, -83, 63, 54], 9, -43, 0.92);
      c.save();
      c.rotate(0.23);
      solid([-13, -42, -17, -65, -6, -57, 0, -71, 7, -57, 16, -66, 12, -42], '#e3aa3b');
      for (const x of [-17, 0, 16]) dot(c, x, x === 0 ? -71 : -66, 1.95, 1.95, rim);
      for (let i = 0; i < 17; i++)
        nib(-13 + i * 1.45, -49 + r() * 4, -7 + i * 1.26, -57 + r() * 3, 0.27 + r() * 0.72, '#382616ad');
      nib(-15, -52, 14, -53, 0.8, ink);
      c.restore();
    }
    const outline = paintCoat(head, a, depth);
    a.lines = redraw(a, outline);
    if (['fringe', 'bob', 'plaits'].includes(a.kind)) {
      c = layer(s, a.front, [-70, -75, 140, 151], 0, -38, 0.34);
      c.save();
      c.scale(1 / 3, 1 / 3);
      hair(c, a, outline);
      c.restore();
    } else if (a.kind === 'tuft') {
      c = layer(s, a.front, [-28, -71, 56, 40], 0, -41, 1.55);
      for (let k = 0; k < 8; k++) {
        const x = 16 * r() - 9;
        nib(x, -41, x - 14 + r() * 25, -51 - r() * 13, 0.7 + r() * 1.4, rim);
      }
    } else if (
      ['wilt', 'plume', 'antenna', 'boat', 'beret', 'witch', 'hat', 'beanie', 'halo'].includes(a.kind)
    ) {
      const long = ['wilt', 'plume', 'antenna'].includes(a.kind);
      c = layer(s, a.front, [-58, -99, 116, 79], 0, -43, long ? 1.08 : 0.5);
      detail(c, a);
    } else detail(head, a);
    rub(head, -69, -109, 138, 184, 0.35);
    return head.canvas;
  }
  function slips(c, parts, a, t, phase) {
    for (const part of parts) {
      const { pinX, pinY, side, weight, image, bounds } = part;
      const tip = side < 0 ? a.life.drag * 0.7 : a.life.swing;
      const twitch = side * Math.max(0, Math.sin((t * TAU * 5) / 16 + side * 2.7 + phase)) ** 9;
      c.save();
      c.translate(pinX, pinY);
      c.rotate((tip + 0.155 * twitch) * weight);
      c.translate(-pinX, -pinY);
      c.drawImage(image, ...bounds);
      c.restore();
    }
  }
  function strokes(c, a, t, phase) {
    const frame = a.lines[Math.floor(t * 8 + phase) % a.lines.length];
    stroke(c, frame.ink, a.crowd ? 0.96 : 0.63, '#1d17166b');
    if (!a.crowd) stroke(c, frame.light, 0.46, '#fce5b747');
    if (a.fur) {
      const sway = a.life.drag * 13;
      c.beginPath();
      for (const [x, y, u, v] of a.fur) {
        c.moveTo(x, y);
        c.quadraticCurveTo((x + u) * 0.5, (y + v) * 0.5, u + sway, v - 0.52 * Math.abs(sway));
      }
      c.lineWidth = 0.84;
      c.strokeStyle = '#211b1bd6';
      c.stroke();
    }
  }
  // Eyes are independent paper cutouts. Their local coordinates include the
  // head rotation, so even a tilted face looks straight at the butterfly.
  function eyeSprites(i) {
    const r = random(321 + i),
      c = sheet(336);
    c.scale(3, 3);
    c.translate(56, 56);
    const p = rough(r, 0, 0, 43, 43, 0.046);
    c.fillStyle = '#fbf6e8';
    c.fill(p);
    c.save();
    c.clip(p);
    const socket = c.createRadialGradient(1, 7, 17, 0, 2, 47);
    socket.addColorStop(0, '#fffae650');
    socket.addColorStop(0.71, '#5a44330a');
    socket.addColorStop(1, '#291d1478');
    c.fillStyle = socket;
    c.fillRect(-53, -53, 106, 106);
    for (let j = 0; j < 36; j++) {
      const x = r() * 92 - 46,
        y = r() * 94 - 47;
      scratch(c, r, x, y, x + 12, y - 4, r() * 0.72, '#39332851');
    }
    c.restore();
    const pencil = new Sketch(c, random(175 + i));
    const edge = pencil.blobPts(0, 0, 45, 46, 0.14, 0.32);
    pencil.broken([...edge, edge[0]], pencil.jr(4.5, 7.8), { alpha: 0.96, ghost: true, over: 3 });
    pencil.sline([...edge, edge[0]], 1.37, 0.85);
    pencil.stroke(edge.slice(1, 14), 4.6, { alpha: 0.81, amp: 3, ghost: true });
    for (let n = 0; n < 21; n++) {
      const angle = Math.PI * (0.09 + 0.78 * r()),
        x = Math.cos(angle) * 44,
        y = Math.sin(angle) * 44;
      scratch(c, r, x, y, x - 5, y + 7 + r() * 6, 0.42 + r() * 1.7, '#c7bba59c');
    }
    rub(c, -56, -56, 112, 112, 0.27);
    const pupil = sheet(192);
    pupil.scale(3, 3);
    pupil.translate(32, 32);
    pupil.fillStyle = '#171615';
    pupil.fill(rough(r, 0, 0, 28, 28, 0.125, 0.86));
    for (let n = 0; n < 3; n++)
      stroke(pupil, rough(r, 0, 0, 27 + r() * 2, 27 + r() * 2, 0.12), 1.85, '#2b251dcf');
    if (i === 2 || i === 5) dot(pupil, -8, -11, 3.8, 4, ivory);
    rub(pupil, -32, -32, 64, 64, 0.61);
    return { white: c.canvas, black: pupil.canvas };
  }
  const eyes = Array.from({ length: 6 }, (_, i) => eyeSprites(i));
  // Four wings, two hinges. Each paper wing is textured only once.
  function wing(upper) {
    const c = sheet(180, 240),
      r = random(upper ? 242 : 21);
    c.scale(3, 3);
    c.translate(2, 52);
    const p = new Path2D(
      upper
        ? 'M0 0 C4 -15 12 -38 42 -48 Q58 -55 54 -38 L50 -22 Q48 -13 38 -9 Q22 -1 0 0Z'
        : 'M1 0 Q33 -17 40 0 C44 10 34 19 24 21 L20 26 Q11 23 7 11Z',
    );
    c.save();
    c.clip(p);
    const g = c.createLinearGradient(0, 0, 47, -21);
    g.addColorStop(0, '#a5100b');
    g.addColorStop(0.4, upper ? '#ff3e10' : '#eb2708');
    g.addColorStop(1, upper ? '#ff4a1f' : '#fd3109');
    c.fillStyle = g;
    c.fill(p);
    for (let i = 0; i < 380; i++) {
      const x = r() * 56,
        y = r() * 75 - 48;
      line(c, [x, y, x + r() * 4, y - r() * 4], 0.24 + r() * 0.73, r() < 0.52 ? '#ffaf574b' : '#9e0a0038');
    }
    c.restore();
    stroke(c, p, 0.95, '#cb2009');
    const q = upper
      ? [
          [45, -42],
          [46, -27],
          [32, -12],
        ]
      : [
          [34, 5],
          [24, 15],
        ];
    for (const [x, y] of q) {
      line(c, [0, 0, x * 0.44, y * 0.63, x, y], 0.86, '#ab190d8c');
      dot(c, x, y, 1.3, 2, '#ffb06da6', 0.72);
    }
    return c.canvas;
  }
  const fore = wing(true),
    hind = wing(false);
  function butterfly(c, x, y, size, angle, t, energy, night) {
    c.save();
    c.translate(x, y);
    if (night > 0.01) {
      const rad = size * 3.6;
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rad);
      g.addColorStop(0, 'rgba(255,97,26,' + night * 0.66 + ')');
      g.addColorStop(0.24, 'rgba(238,53,8,' + night * 0.23 + ')');
      g.addColorStop(1, '#ff4a0000');
      c.fillStyle = g;
      c.fillRect(-rad, -rad, 2 * rad, 2 * rad);
    }
    c.rotate(angle);
    c.scale(size / 100, size / 100);
    const strokeT = Math.cos(t * 53 + Math.sin(t * 13) * 1.6);
    for (const d of [-1, 1]) {
      c.save();
      const f = 0.28 + 0.73 * (0.5 + 0.5 * strokeT) ** 0.66;
      c.scale(d * f * (1 - angle * d * 0.12), 1);
      c.rotate(0.1 * Math.sin(t * 53) + 0.12 * energy);
      c.drawImage(hind, -2, -52, 60, 80);
      c.drawImage(fore, -2, -52, 60, 80);
      c.restore();
      line(c, [0, -6, 3 * d, -17, 9 * d, -23], 1.35, '#712013');
    }
    dot(c, 0, 0, 2.7, 12.5, '#751608');
    dot(c, 0, -11, 3.2, 3.2, '#651409');
    c.restore();
  }
  return {
    random,
    paper,
    rough,
    sheet,
    tooth,
    rub,
    ground,
    scratch,
    portrait,
    slips,
    strokes,
    background,
    eyes,
    butterfly,
    dot,
    line,
    TAU,
  };
})();
