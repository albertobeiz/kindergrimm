'use strict';
// A single graphite cast for the editor, the eye grid and the butterfly scene.
// The standalone version of the crowd can also load this directly from disk.
window.Characters = (() => {
  const { random, dot, line } = Pencil;
  const ink = '#201d1c',
    paper = '#dfd5bd';
  const colors = ['#b14735', '#41506c', '#ce963c', '#657448', '#753b52', '#367671'];
  // Pigments from the original pencil box. The paper shows through more
  // on the pale washes. A deep pigment can still catch a coloured edge.
  const pigments = {
    soot: [30, 27, 30],
    indigo: [42, 63, 105],
    petrol: [37, 89, 88],
    wine: [123, 53, 65],
    aubergine: [83, 60, 92],
    charcoal: [73, 73, 68],
    sage: [118, 146, 88],
    ochre: [211, 154, 64],
    rust: [187, 91, 56],
    teal: [92, 158, 146],
    blue: [104, 138, 182],
    lilac: [148, 118, 170],
    blush: [226, 162, 158],
    clay: [195, 139, 102],
    ivory: [237, 214, 165],
    chalk: [224, 223, 209],
  };
  // Relative head height, superellipse exponent and taper.
  const shapes = {
    round: [0.97, 0.94, -0.04],
    loaf: [0.73, 0.65, 0.06],
    egg: [1.15, 0.99, 0.25],
    square: [0.91, 0.54, 0.04],
    pear: [1.02, 0.76, 0.32],
    pebble: [0.83, 1.08, -0.14],
    tall: [1.19, 0.71, -0.06],
    bean: [0.95, 0.72, -0.26],
    dumpling: [0.77, 0.84, 0.27],
  };
  const choices = {
    nature: Object.keys(Life.profiles),
    body: Object.keys(shapes),
    color: Object.keys(pigments),
    eyes: Faces.roles,
    mouth: [
      'grin',
      'v',
      'tiny',
      'whistle',
      'line',
      'dot',
      'worry',
      'tooth',
      'buck',
      'muzzle',
      'cat',
      'beak',
      'beam',
      'crooked',
      'hush',
      'needles',
      'laugh',
      'tongue',
      'grit',
      'fang',
      'seam',
    ],
    extras: [
      'plain',
      'tuft',
      'flop',
      'bunny',
      'horn',
      'bear',
      'cat',
      'sprout',
      'curl',
      'crown',
      'flower',
      'beanie',
      'twig',
      'muffs',
      'witch',
      'beret',
      'boat',
      'antenna',
      'rags',
      'hat',
      'halo',
      'plume',
      'fringe',
      'bob',
      'plaits',
      'mend',
      'crack',
      'wilt',
    ],
    finish: ['spiky', 'velvet', 'curls', 'shag', 'dapple', 'patch', 'salt', 'striped', 'snow', 'charcoal'],
    pose: ['rest', 'wave', 'fly', 'shy', 'proud', 'cheer', 'swing', 'shrug'],
    outfit: [
      'overalls',
      'scarf',
      'sailor',
      'dots',
      'hoodie',
      'bowtie',
      'raincoat',
      'patch',
      'stripes',
      'romper',
    ],
  };
  // Three base silhouettes for the graphite characters and crowd.
  const bodies = {
    ball: [
      'Ball',
      {
        nature: 'curious',
        body: 'round',
        eyes: 'periscope',
        mouth: 'line',
        extras: 'sprout',
        finish: 'patch',
        color: 'teal',
      },
    ],
    fluff: [
      'Ball with limbs',
      {
        nature: 'shy',
        body: 'round',
        eyes: 'round',
        mouth: 'dot',
        extras: 'crown',
        finish: 'spiky',
        pose: 'rest',
        color: 'indigo',
      },
    ],
    biped: [
      'Biped',
      {
        nature: 'skittish',
        body: 'pebble',
        eyes: 'weeping',
        mouth: 'fang',
        extras: 'twig',
        finish: 'velvet',
        color: 'ivory',
        pose: 'rest',
        outfit: 'scarf',
      },
    ],
  };
  function fields(id) {
    const keys = ['body', 'eyes', 'mouth', 'extras', 'color', 'finish'];
    if (id !== 'ball') keys.push('pose');
    if (id === 'biped') keys.push('outfit');
    keys.push('nature');
    return keys;
  }

  // The remainder selects the variant. The rest seeds small differences
  // in pencil marks, proportions and timing.
  const pick = (key, seed) => choices[key][seed % choices[key].length];
  function withIndex(key, seed, index) {
    const count = choices[key].length;
    return seed - (seed % count) + index;
  }
  function recipe(id, seed) {
    const defaults = bodies[id][1],
      r = random(seed ?? 412);
    const rolls = {};
    for (const key of fields(id)) {
      const n = Math.floor(r() * 1e9);
      rolls[key] = seed === undefined ? withIndex(key, n, choices[key].indexOf(defaults[key])) : n;
    }
    return { dim: '2d', id, rolls };
  }

  // Deal without replacement within a sheet. A larger viewport can reveal
  // extra rows without changing the existing cells.
  function deck(seed) {
    const r = random(seed);
    const shuffle = (items) => {
      const bag = items.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      return bag;
    };
    const cards = [];
    const bags = {};
    function next(key, list) {
      if (!bags[key]?.length) bags[key] = shuffle(list);
      return bags[key].pop();
    }
    return (index) => {
      while (cards.length <= index) {
        const id = next('type', Object.keys(bodies));
        const m = recipe(id, Math.floor(r() * 1e9));
        for (const [key, n] of Object.entries(m.rolls)) {
          m.rolls[key] = withIndex(
            key,
            n,
            next(
              key,
              choices[key].map((_, i) => i),
            ),
          );
        }
        cards.push(m);
      }
      return cards[index];
    };
  }

  function build(model, pixels, depth = 1, crowd = false) {
    const { id, rolls } = model;
    const ball = id === 'ball',
      biped = id === 'biped';
    const a = Faces.make(rolls.eyes, pick('eyes', rolls.eyes));
    const [height, squareness, taper] = shapes[pick('body', rolls.body)];
    const body = random(rolls.body);
    const coat = pick('finish', rolls.finish);
    const color = pick('color', rolls.color);
    const pigment = pigments[color];
    const accent = random(rolls.extras);
    Object.assign(a, {
      ball,
      crowd,
      seed: rolls.finish,
      extraSeed: rolls.extras,
      life: Life.create(pick('nature', rolls.nature)),
      rarity: Life.rare(rolls.extras),
      coat,
      height: height * (0.965 + body() * 0.07),
      squareness,
      taper,
      pigment,
      light: pigment[0] * 0.299 + pigment[1] * 0.587 + pigment[2] * 0.114 > 96,
      colorSeed: rolls.color,
      shapeSeed: rolls.body,
      eyeSeed: rolls.eyes,
      kind: pick('extras', rolls.extras),
      accent: colors[Math.floor(accent() * colors.length)],
      mirror: accent() < 0.5 ? -1 : 1,
      mouth: pick('mouth', rolls.mouth),
      cheek: accent() < 0.38,
    });
    if (a.rarity === 'oracle') a.kind = 'plain';
    if (a.role === 'round') {
      a.sockets.forEach((s, i) =>
        Object.assign(s, { x: s.side * 17, y: i ? -2 : -3, rx: i ? 15.6 : 16.5, ry: i ? 16.8 : 17.3 }),
      );
      a.pupil = 0.32;
      a.sockets[0].y -= 1.5;
      a.sockets[1].ry -= 1.3;
    }
    const lowest = Math.max(...a.sockets.map((e) => e.y + e.ry));
    a.my = Math.max(16, lowest + (['cat', 'grin', 'laugh', 'muzzle', 'beam'].includes(a.mouth) ? 8 : 5));
    const pose = ball ? null : pick('pose', rolls.pose);
    const stance = random(rolls.pose ?? 0);
    const spread = ball ? 0 : pose === 'shy' ? 9 : pose === 'proud' ? 21 : 12 + stance() * 5;
    const legs = ball ? 0 : (biped ? 24 : 17) + stance() * (biped ? 11 : 8);
    const torso = biped ? 44 + body() * 12 : 0;
    const rise = legs + torso + a.height * (biped ? 37 : 47);
    const top =
      {
        witch: 94,
        bunny: 89,
        twig: 88,
        rags: 66,
        crown: 76,
        curl: 76,
        sprout: 76,
        antenna: 76,
        beanie: 81,
        beret: 71,
        boat: 83,
        hat: 78,
        halo: 76,
        plume: 81,
        wilt: 80,
      }[a.kind] ?? 61;
    const garment = biped ? clothing(rolls.outfit, pixels) : null;
    const wide = ['wave', 'fly', 'cheer', 'shrug'].includes(pose);
    const sprite = Pencil.portrait(a, pixels, depth);
    a.shadows = Faces.shadows(a, pixels);
    const actor = {
      model,
      a,
      ball,
      biped,
      pose,
      spread,
      legs,
      torso,
      rise,
      garment,
      hand: stance() < 0.5 ? -1 : 1,
      w:
        a.rarity === 'moth'
          ? 209
          : a.rarity === 'satellite'
            ? 178
            : ball
              ? 123
              : biped
                ? 134
                : wide
                  ? 158
                  : 132,
      h: rise + (a.rarity === 'oracle' ? 104 : top) * a.height,
      sprite,
    };
    actor.cast = silhouette(actor, pixels);
    return actor;
  }

  // Pull a graphite impression from the actual silhouette. Do this once per
  // actor, so the light can project it across the page without a live blur.
  function silhouette(b, pixels) {
    const { a, rise, sprite, garment, legs, torso, spread } = b;
    const h = Math.ceil(rise + 105 * a.height);
    const k = Math.min(3, Math.max(0.45, pixels / 140));
    const width = Math.max(144, b.w);
    const c = Pencil.sheet(width * k, h * k);
    c.scale(k, k);
    c.translate(width / 2, h);
    if (!b.ball) {
      for (const d of [-1, 1]) {
        line(c, [d * spread, 0, d * 13, -legs - 21], b.biped ? 7 : 3, ink);
        dot(c, d * spread, -3, b.biped ? 9 : 6, 3, ink);
      }
    }
    if (garment) {
      c.save();
      c.translate(0, -legs);
      c.scale(1, torso / 50);
      c.drawImage(garment.image, -44, -61, 88, 72);
      c.restore();
    }
    c.save();
    c.translate(0, -rise);
    c.scale(1, a.height);
    if (a.rarity) Oddities.paint(c, a, 0, 0, 0, 0, 0, false);
    for (const part of a.back) c.drawImage(part.image, ...part.bounds);
    c.drawImage(sprite, -69, -109, 138, 184);
    for (const part of a.front) c.drawImage(part.image, ...part.bounds);
    c.restore();
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#160f10';
    c.fillRect(-width / 2, -h, width, h);
    const r = random(a.shapeSeed);
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#0005';
    c.fillRect(-width / 2, -h, width, h);
    for (let i = 0; i < (a.crowd ? 50 : 185); i++) {
      const y = -r() * h;
      const x = r() * (width - 90) - width / 2;
      line(c, [x - 20, y, x + 51, y - r() * 7, x + 112, y - 10], 0.4 + r() * 2, '#0009');
    }
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < (a.crowd ? 19 : 105); i++) {
      const y = r() * 2 - 1;
      const span = 50 * Math.sqrt(1 - y * y);
      const x = (r() * 2 - 1) * span,
        v = y * a.height * 47 - rise;
      line(c, [x - 7, v + 1.6, x, v, x + r() * 14, v - r() * 3], r() * 2 + 0.24, '#2d1f1766');
    }
    return { image: c.canvas, h, width };
  }

  function shadow(c, b, lx, ly, near, night = 0, lift = 0) {
    const { cast, a } = b;
    const length = (0.24 + near * 0.16 + night * 0.26) * (1 + a.life.nod - 0.08 * lift);
    c.save();
    c.globalAlpha = 0.29 + near * 0.13 + night * 0.28;
    c.transform(1, 0, lx * length + a.life.tilt * 0.15, -0.078 + 0.044 * ly, 0, 0);
    c.drawImage(cast.image, -cast.width / 2, -cast.h, cast.width, cast.h);
    c.restore();
  }

  function dispose(b) {
    const { a } = b;
    const pictures = [
      b.sprite,
      b.cast.image,
      a.shadows,
      b.garment?.image,
      ...a.sockets.map((e) => e.brow),
      ...a.back.map((p) => p.image),
      ...a.front.map((p) => p.image),
    ];
    for (const canvas of pictures) if (canvas) canvas.width = canvas.height = 0;
  }

  // Paint clothing once in hip coordinates so the breathing motion can
  // stretch the fabric while both boots stay on the ground.
  function clothing(seed, pixels) {
    const outfit = pick('outfit', seed),
      r = random(seed);
    const color = colors[Math.floor(r() * colors.length)];
    const base =
      outfit === 'scarf'
        ? ink
        : outfit === 'bowtie' || outfit === 'overalls' || outfit === 'sailor' || outfit === 'stripes'
          ? paper
          : color;
    const k = Math.max(0.6, pixels / 100);
    const c = Pencil.sheet(88 * k, 72 * k);
    c.scale(k, k);
    c.translate(44, 61);
    const path = (d, fill, w = 1.6, edge = ink) => {
      const p = new Path2D(d);
      if (fill) {
        c.fillStyle = fill;
        c.fill(p);
      }
      if (w) {
        c.lineWidth = w;
        c.strokeStyle = edge;
        c.stroke(p);
      }
      return p;
    };
    const button = (x, y) => {
      dot(c, x, y, 2.7, 2.7, ink);
      dot(c, x - 0.35, y - 0.4, 1.56, 1.65, '#b39b74');
      dot(c, x - 0.85, y - 0.96, 0.6, 0.6, paper);
    };
    const jacket = path(
      outfit === 'raincoat'
        ? 'M-15 -54 Q-21 -48 -30 0 Q0 6 30 0 L17 -54Z'
        : 'M-14 -53 Q-26 -45 -25 -12 Q-24 3 0 2 Q24 3 25 -11 Q25 -43 14 -53Z',
      base,
      2,
    );
    c.save();
    c.clip(jacket);
    switch (outfit) {
      case 'overalls':
      case 'romper':
        if (outfit === 'overalls') {
          for (let i = 0; i < 4; i++) line(c, [-26, -36 + i * 5, 25, -35 + i * 5], 2, '#944432');
        }
        path(
          'M-28 -18 L-16 -23 -19 -49 -12 -48 -9 -31 9 -31 12 -51 19 -50 16 -22 27 -18 25 6 -27 6Z',
          outfit === 'overalls' ? '#535967' : ink,
        );
        button(-12, -27);
        button(12, -27);
        path('M-8 -20 L8 -20 7 -12 Q0 -5 -7 -12Z', null, 1.2, paper);
        break;
      case 'sailor':
      case 'stripes':
        for (let i = 0; i < 6; i++)
          path('M-28 ' + (-39 + i * 7) + ' q23 6 56 1', null, 3.8, outfit === 'sailor' ? '#275a8f' : color);
        if (outfit === 'sailor') {
          path('M-24 -44 L0 -18 24 -44 20 -56 -24 -54Z', '#393e44');
          path('M-21 -46 L0 -23 20 -46', null, 1.5, paper);
          path('M-2 -25 L-6 -10 1 -13 7 -10 2 -25Z', '#a44432');
        }
        break;
      case 'raincoat':
        line(c, [0, -46, 1, 1], 1.4, ink);
        for (const x of [-7, 7]) for (const y of [-27, -17, -7]) button(x, y);
        break;
      case 'bowtie':
        for (const y of [-21, -13, -5]) dot(c, 0, y, 1.9, 1.9, ink);
        path('M-2 -31 Q-24 -48 -16 -22 L0 -29 17 -22 Q22 -47 -2 -31Z', color, 2);
        dot(c, 0, -31, 5, 5, ink);
        dot(c, 0, -31, 3.4, 3.4, color);
        break;
      case 'hoodie':
        path('M-11 -18 L10 -18 16 -6 Q0 -2 -16 -6Z', null, 1.35, '#201e1bb0');
        for (const d of [-1, 1]) {
          line(c, [d * 7, -44, d * 6, -23], 1.9, paper);
          dot(c, d * 6, -22, 1.7, 2, ink);
        }
        break;
      case 'patch':
        path('M-3 -19 L12 -24 15 -11 1 -6Z', '#ad9980', 1.2);
        for (let i = 0; i < 5; i++)
          line(c, [i * 3 - 3, -20 - i * 0.96, i * 3 - 1, -17 - i * 0.96], 0.78, ink);
        break;
      case 'dots':
        for (let i = 0; i < 5; i++)
          for (let j = -2; j < 3; j++) dot(c, 11 * j + (i % 2) * 5, -40 + i * 9, 2.55, 2.4, paper);
        break;
      case 'scarf':
        for (const y of [-15, -6]) button(0, y);
        break;
    }
    const shade = c.createLinearGradient(-24, 0, 26, 0);
    shade.addColorStop(0, '#2c140530');
    shade.addColorStop(0.28, '#ffffff0e');
    shade.addColorStop(0.7, '#ffffff02');
    shade.addColorStop(1, '#140c0250');
    c.fillStyle = shade;
    c.fillRect(-32, -58, 64, 64);
    c.globalCompositeOperation = 'multiply';
    c.globalAlpha = 0.6;
    c.drawImage(Pencil.tooth, 40 + r() * 200, 90, 137, 123, -32, -58, 64, 64);
    c.restore();
    if (outfit === 'scarf' || outfit === 'raincoat' || outfit === 'hoodie') {
      const trim = outfit === 'scarf' ? '#903c2c' : color;
      path('M-25 -45 Q0 -38 25 -45 Q33 -38 24 -30 Q4 -25 -25 -31 Q-32 -36 -25 -45Z', trim);
      path('M-23 -37 Q2 -31 24 -36', null, 1.35, '#fff9e086');
    }
    c.save();
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 115; i++) {
      const x = r() * 69 - 40,
        y = r() * 61 - 60;
      Pencil.scratch(
        c,
        r,
        x,
        y,
        x + 12 + r() * 21,
        y - 6,
        0.16 + r() * 0.65,
        r() > 0.4 ? '#100e0a6a' : '#eadcc241',
      );
    }
    c.restore();
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(r() * 2.9 - 1.6, r() * 2.7 - 1.1);
      c.lineWidth = r() * 0.56 + 0.15;
      c.strokeStyle = '#251e1a97';
      c.stroke(jacket);
      c.restore();
    }
    Pencil.rub(c, -44, -61, 88, 72, 1);
    return { image: c.canvas, base, color, outfit };
  }

  function scarf(c, life, t, phase) {
    const bend = 16 * life.swing;
    const end = 26 * life.drag + 2.45 * Math.sin((t * Pencil.TAU * 7) / 16 + phase);
    const x = -41 - 0.36 * end;
    const y = -24 - end;
    const cloth = new Path2D();
    cloth.moveTo(-20, -34);
    cloth.bezierCurveTo(-26, -27 - bend, -33, y - 0.7 * bend, x, y);
    cloth.lineTo(x + 2, y + 10);
    cloth.bezierCurveTo(-26, y + 12, -23, -24 - bend, -13, -31);
    cloth.closePath();
    c.fillStyle = '#903c2c';
    c.fill(cloth);
    c.strokeStyle = ink;
    c.lineWidth = 1.5;
    c.stroke(cloth);
    c.save();
    c.clip(cloth);
    for (let i = 0; i < 24; i++)
      line(c, [x - 5 + i * 1.46, y + 15, x + 2 + i * 1.46, y - 17], 0.61, i % 4 ? '#29130c7a' : '#f8cc984f');
    line(c, [x, y + 3, -29, y + 2 - bend * 0.42, -19, -32], 0.77, '#ffd9a86b');
    c.restore();
    for (let i = 0; i < 4; i++)
      line(c, [x + i * 0.56, y + 1 + i * 3, x - 5 + i * 0.47, y + 2 + i * 3 - end * 0.25], 1.34, ink);
  }

  // Elbow and wrist positions in a right-facing half profile. Reflect for
  // the other arm. The two bodies have different shoulder anchors.
  const poses = {
    rest: [
      [54, 26, 54, 39],
      [32, 14, 34, 32],
    ],
    wave: [
      [66, 8, 70, -14],
      [40, 6, 54, -13],
    ],
    fly: [
      [57, 12, 76, 10],
      [34, 8, 53, 6],
    ],
    shy: [
      [52, 37, 35, 49],
      [35, 18, 19, 32],
    ],
    proud: [
      [61, 24, 46, 35],
      [39, 13, 26, 24],
    ],
    cheer: [
      [58, -1, 67, -19],
      [37, -3, 49, -19],
    ],
    swing: [
      [56, 27, 64, 43],
      [33, 17, 45, 28],
    ],
    shrug: [
      [57, 28, 69, 13],
      [37, 17, 49, 6],
    ],
  };

  // Two loose passes around each joint. The grain is attached to the
  // segment, so even the waving hand doesn't shimmer between frames.
  function limb(c, b, points, width, fill) {
    const [x, y, m, n, u, v] = points;
    line(c, points, width, '#251d1dea');
    if (fill) line(c, points, width * 0.63, fill);
    if (b.a.crowd) return;
    const r = random(b.model.rolls.pose);
    for (const dir of [-1, 1]) {
      const f = dir * (width * 0.52 + 0.39);
      const edge = [];
      for (let j = 0; j < 2; j++) {
        const a = j ? m : x,
          d = j ? n : y;
        const dx = (j ? u : m) - a,
          dy = (j ? v : n) - d;
        const scale = f / (Math.hypot(dx, dy) || 1);
        for (let i = 0; i < 8; i++) {
          const t = i / 7;
          edge.push(a + dx * t + dy * scale + r() - 0.5, d + dy * t - dx * scale + r() - 0.5);
        }
      }
      line(c, edge, dir > 0 ? 0.59 : 0.82, '#251c18b3');
    }
    line(c, [m - 1, n - 1, (m + u) / 2 - 1, (n + v) / 2, u - 0.8, v], 0.51, '#f4e3bb63');
  }

  function arms(c, b, shift, headY, hips, torso, t, phase, small, walk) {
    const { biped, pose } = b;
    const wave = pose === 'wave';
    for (const d of [-1, 1]) {
      const lead = d === b.hand;
      const mode = (wave || pose === 'swing') && !lead ? 'rest' : pose;
      const [ex, ey, hx, hy] = poses[mode][biped ? 1 : 0];
      const motion = small ? 0 : Math.sin(t * 2.35 + phase + d) * 2;
      const wag = mode === 'wave' && !small ? Math.sin(t * 5 + phase) * 7 : 0;
      const swing = walk ? -d * walk.sway : 0;
      const push = walk ? Math.min(1, Math.max(0, d * walk.reach * 2.8)) : 0;
      const x = hx + wag + motion + swing * (biped ? 7 : 5) + push * ((biped ? 55 : 70) - hx),
        y = hy + motion * 0.32 - swing * (biped ? 8 : 11) + push * ((biped ? -6 : 6) - hy);
      c.save();
      c.translate(biped ? shift * 0.55 : shift, biped ? hips - torso * 0.66 : headY);
      c.scale(d, biped ? torso / 49 : b.a.height);
      const points = biped
        ? [15, 2, ex + swing * 5, ey - swing * 3, x, y]
        : [32, 12, ex + swing * 3, ey - swing * 6, x, y];
      if (push) {
        points[2] += ((biped ? 35 : 52) - ex) * push;
        points[3] += (9 - ey) * push;
      }
      limb(c, b, points, biped ? 6.5 : 1.65, b.garment?.base);
      const glove = biped ? 3.7 : 2.9;
      dot(c, x, y, glove, glove * 1.22, ink, -0.22);
      if (['wave', 'cheer', 'shrug'].includes(mode))
        dot(c, x - glove * 0.76, y, glove * 0.55, glove * 0.79, ink, -0.62);
      if (biped) {
        dot(c, x + 0.1, y, glove * 0.71, glove * 0.82, paper, -0.3);
        line(c, [x - 2.9, y - 1, x + 1, y - 2.2, x + 3.1, y - 1.6], 0.56, '#281e1aca');
      }
      if (!b.a.crowd) {
        line(
          c,
          [
            x - glove,
            y - 1,
            x - glove + 0.2,
            y + 2.6,
            x + 0.4,
            y + glove * 1.35,
            x + glove + 0.32,
            y + 1.6,
            x + glove - 0.3,
            y - 2,
          ],
          0.54,
          '#2d231cbd',
        );
      }
      c.restore();
    }
  }

  function stance(c, b, shift, hips, walk) {
    const { ball, biped, spread } = b;
    const width = biped ? 32 : ball ? 43 : 38;
    dot(c, 0, 0, width, 4.2, '#3927181b');
    dot(c, 0, 0, width * 0.7, 2.4, '#36241930');
    if (ball) return;
    for (const d of [-1, 1]) {
      // The torso is midway between the two soles. The opposite offsets
      // cancel its translation exactly on the foot carrying the weight.
      const moving = walk && d === walk.side;
      const sign = moving ? 1 : -1;
      const x = d * spread + (walk ? sign * walk.offsetX : 0);
      const floor = walk ? sign * walk.offsetY : 0;
      const lift = moving ? walk.lift : 0;
      const y = floor - lift * (biped ? 13 : 10.5);
      if (walk) dot(c, x, floor, biped ? 10 : 6.5, 1.9, lift > 0.5 ? '#281d1010' : '#281d1038');
      const bend = b.pose === 'shy' ? -3 : b.pose === 'proud' ? 3 : 1;
      const leg = [
        x,
        y - (biped ? 6 : 2),
        (x + d * spread) * 0.5 + d * (bend + lift * (biped ? 9 : 7)) + shift * 0.2,
        (hips + y) * 0.5 - lift * 3,
        d * 12 + shift * 0.47,
        hips - (biped ? 10 : 21),
      ];
      limb(c, b, leg, biped ? 6.7 : 2.04, biped ? '#524b48' : null);
      if (walk) {
        c.save();
        c.translate(x, y);
        c.rotate(-d * 0.33 * lift);
        c.translate(-x, 0);
      }
      if (biped) {
        line(c, [x, -5, x, -12], 4, paper);
        line(c, [x - 3.1, -10, x + 3.1, -10], 1.7, b.garment.color);
        dot(c, x + d * 2.7, -3.9, 8.5, 4.5, ink, d * 0.08);
        dot(c, x + d * 4, -5.7, 3.5, 0.75, '#fff8df55', d * 0.16);
        if (!b.a.crowd) {
          line(
            c,
            [
              x - 5 * d,
              -2,
              x - 4 * d,
              -7.7,
              x + d,
              -8.4,
              x + 8 * d,
              -7.4,
              x + 12 * d,
              -4.4,
              x + 10 * d,
              -0.5,
            ],
            0.62,
            '#36291ea0',
          );
          for (let i = 0; i < 5; i++)
            line(c, [x + d * (i * 2 - 3), -5, x + d * (i * 2 - 5), -2], 0.43, '#fff6d84b');
        }
        line(c, [x - d * 5, -1, x + d * 10, -1], 2, ink);
      } else dot(c, x + d * 2.1, -1.6, 5.3, 2.1, ink, d * 0.12);
      if (walk) c.restore();
    }
  }

  function paint(
    c,
    b,
    {
      x,
      y,
      blink,
      stretch,
      t,
      phase = 0,
      turn = x * 0.062,
      lean = x * 3.6,
      fear = 0,
      night = 0,
      near = 0,
      opacity = 1,
      small = false,
      walk = null,
    },
  ) {
    const { a, ball, biped, rise } = b;
    const life = a.life;
    turn += life.tilt;
    lean += 100 * life.profile.lean * near * x + life.echo * 3;
    stretch += life.nod;
    const lift = walk?.lift ?? 0,
      sway = walk?.sway ?? 0,
      drive = walk?.drive ?? 0;
    // The legless ones rock from rim to rim, with the bottom held on the page.
    const squash = ball ? stretch - 0.105 * lift : stretch;
    const tall = 1 + squash,
      wide = 1 - squash * 0.44;
    const shift = ball ? 0 : lean - sway * 3.3 + drive * 3;
    const bob = ball ? 0 : lift * (biped ? 4.8 : 3.85);
    const headY = -(rise * tall) + (ball ? 0 : y * 1.4) - bob;
    const hips = -b.legs * (1 + stretch * 0.56) - bob;
    turn += 0.087 * drive - 0.076 * sway;
    const torso = b.torso * tall;
    c.lineCap = c.lineJoin = 'round';
    c.globalAlpha = opacity;
    stance(c, b, shift, hips, walk);
    if (!ball) arms(c, b, shift, headY, hips, torso, t, phase, small, walk);
    if (biped) {
      c.save();
      c.transform(wide, 0, (-shift * 0.46) / torso, torso / 50, shift * 0.46, hips);
      c.drawImage(b.garment.image, -44, -61, 88, 72);
      if (b.garment.outfit === 'scarf') scarf(c, life, t, phase);
      c.restore();
    }
    c.save();
    if (ball) {
      // A horizontal shear pivots at the contact point of a limbless body.
      const shear = walk ? -(lean + drive * 6 - sway * 7) / (rise * tall) : -lean / rise;
      c.transform(1, 0, shear, 1, 0, 0);
      c.translate(0, headY);
    } else {
      c.translate(shift, headY);
      c.rotate(turn);
    }
    c.scale(wide, a.height * tall);
    if (a.rarity) Oddities.paint(c, a, t, phase, x, y, blink, false);
    Pencil.slips(c, a.back, a, t, phase);
    c.drawImage(b.sprite, -69, -109, 138, 184);
    Pencil.strokes(c, a, t, phase);
    Pencil.slips(c, a.front, a, t, phase);
    if (a.rarity) Oddities.paint(c, a, t, phase, x, y, blink, true);
    c.globalAlpha = 1;
    const angle = ball ? 0 : turn;
    const co = Math.cos(angle),
      si = Math.sin(angle);
    const ex = (x * co + y * si) / wide,
      ey = (y * co - x * si) / (a.height * tall);
    const magnitude = Math.max(1, Math.hypot(ex, ey));
    Faces.face(c, a, ex / magnitude, ey / magnitude, blink, fear, night, near, t);
    c.restore();
    c.globalAlpha = 1;
  }
  return { bodies, choices, pick, recipe, deck, withIndex, build, paint, shadow, dispose };
})();
