'use strict';
// A role describes the eyes and their reflexes. All three silhouettes can wear it.
// An entire deck appears at every depth, including the front row.
window.Faces = (() => {
  const { random, dot, line, TAU } = Pencil;
  const pale = '#f0e9d8',
    dark = '#181615';
  const roles = [
    'owl',
    'sleepy',
    'beads',
    'moth',
    'cyclops',
    'suspicious',
    'saucer',
    'cat',
    'sparks',
    'trio',
    'stitches',
    'long',
    'round',
    'glasses',
    'cross',
    'squint',
    'puppy',
    'wild',
    'marbles',
    'dreamer',
    'raccoon',
    'buttons',
    'glow',
    'visor',
    'hollow',
    'wink',
    'moons',
    'periscope',
    'bubbles',
    'pins',
    'diamond',
    'eclipse',
    'weeping',
    'widow',
    'ragdoll',
    'haunt',
    'oracle',
    'sleepless',
  ];
  // Shuffle each block independently, then swap any role that already
  // occupies a neighbouring seat. A swap must work at both destinations.
  function casting(cast, seed) {
    const r = random(seed ^ 19237);
    for (let start = 0; start < cast.length; start += roles.length) {
      const bag = roles.slice();
      const end = Math.min(start + bag.length, cast.length);
      for (let i = start; i < end; i++) cast[i].role = bag.splice(Math.floor(r() * bag.length), 1)[0];
      const near = (i, role) => cast[i].neighbors.some((n) => n.role === role);
      for (let i = start; i < end; i++) {
        const role = cast[i].role;
        if (!near(i, role)) continue;
        const j = cast.findIndex(
          (other, k) => k >= start && k < end && k !== i && !near(i, other.role) && !near(k, role),
        );
        if (j >= 0) {
          cast[i].role = cast[j].role;
          cast[j].role = role;
        } else if (bag.length) cast[i].role = bag.find((v) => !near(i, v)) || role;
      }
    }
  }
  function make(seed, role) {
    const r = random(seed),
      pick = (...args) => args[Math.floor(r() * args.length)];
    const a = {
      role,
      pupil: 0.32 + r() * 0.2,
      tilt: (r() - 0.5) * 0.24,
      shy: r(),
      sockets: [],
      brow: null,
      pace: 0.9 + r() * 0.37,
      offset: r() * 3 - 1.5,
      stagger: r() * 0.16,
    };
    const eye = (x, y, rx, ry, shape = 'round', iris = 'ink', slope = 0) => {
      a.sockets.push({
        x,
        y,
        rx,
        ry,
        shape,
        iris,
        slope,
        side: Math.sign(x) || 1,
        variant: Math.floor(6 * r()),
      });
    };
    const pair = (gap, rx, ry, shape, iris, slope = 0, level = 0) => {
      const skew = r() * 3 - 1.5;
      for (const d of [-1, 1]) {
        const scale = 0.94 + r() * 0.12;
        eye(gap * d, level + skew * d, rx * scale, ry * scale, shape, iris, slope * d);
      }
    };
    switch (role) {
      case 'weeping':
        a.pupil = 0.235;
        a.brow = 'sad';
        pair(20, 11.9, 13.8, 'round', 'ink', 0.07, 0);
        a.tears = 'both';
        break;
      case 'widow':
        eye(-15, -1, 15, 16, 'round', 'hollow');
        eye(18, 3, 7, 7, 'round', 'ink');
        a.tears = 'left';
        a.pupil = 0.32;
        break;
      case 'ragdoll':
        eye(-18, 1, 7, 8, 'stitch');
        eye(15, -3, 14, 14, 'round', 'button');
        a.brow = 'sad';
        break;
      case 'haunt':
        pair(18, 14, 16, 'round', 'hollow', -0.12);
        a.tears = 'both';
        break;
      case 'oracle':
        eye(0, 0, 24, 16, 'almond', 'slit');
        eye(0, -24, 5.5, 5, 'round', 'ink');
        a.tears = 'centre';
        break;
      case 'sleepless':
        a.pupil = 0.18;
        eye(-16, 1, 13, 11, 'round');
        eye(14, -2, 16, 16, 'round');
        a.brow = 'up';
        a.tears = 'right';
        break;
      case 'owl':
        a.pupil = 0.58;
        pair(17, 16.3, 17, 'round', 'owl', 0, -2);
        break;
      case 'sleepy':
        a.pace = 0.5;
        a.pupil = 0.4;
        pair(16, 14, 13, 'lid', 'ink', 0.085);
        break;
      case 'beads':
        pair(17 + r() * 6, 4.4, 5.4, 'dot');
        break;
      case 'moth':
        a.pupil = 0.73;
        pair(18, 9.3, 17, 'oval', 'shine', 0.19, -3);
        a.lashes = true;
        break;
      case 'cyclops':
        a.pupil = 0.32 + r() * 0.32;
        eye(0, -2, 22 + r() * 4, 21, pick('round', 'round', 'almond'), pick('radial', 'ink', 'slit'));
        break;
      case 'suspicious':
        a.pace = 0.66;
        pair(17, 13, 5.3, 'box', 'ink', -0.09, 2);
        a.pupil = 0.83;
        a.brow = 'flat';
        break;
      case 'saucer':
        a.pace = 1.5;
        a.pupil = 0.18 + r() * 0.09;
        pair(17.2, 16.5, 16);
        a.brow = 'up';
        break;
      case 'cat':
        pair(18, 15, 10.8, 'almond', 'slit', -0.19, -1);
        break;
      case 'sparks':
        a.pupil = 0.57;
        pair(16, 11, 15, 'round', 'star');
        break;
      case 'trio':
        a.pupil = 0.44;
        pair(15, 11.3, 11.9, 'round', 'ink', 0, 6);
        eye(0, -15, 10.4, 9.3, 'almond', 'slit');
        break;
      case 'stitches':
        a.pupil = 0.53;
        eye(-17, -2, 9, 10, 'stitch');
        eye(13, 0, 14, 15);
        break;
      case 'long':
        pair(10.5, 6.5, 17, 'box', 'ink', 0, -4);
        a.pupil = 0.65;
        break;
      case 'glasses':
        a.frames = pick('round', 'box');
        a.pupil = 0.27;
        pair(17.5, 12.4, 11.8, a.frames);
        break;
      case 'cross':
        a.pupil = 0.42;
        pair(16, 14, 11, 'angry', 'ink', -0.22, -2);
        a.brow = 'down';
        break;
      case 'squint':
        a.pace = 1.3;
        pair(17, 10, 7, 'happy');
        break;
      case 'puppy':
        a.pupil = 0.68;
        pair(18, 12, 12, 'sad', 'shine', 0.25, 2);
        a.brow = 'sad';
        break;
      case 'wild': {
        a.tilt *= 1.6;
        a.pupil = 0.3;
        a.pace = 1.6;
        const d = pick(1, -1);
        eye(-12 * d, -1, 19, 20, 'round', pick('spiral', 'ink'));
        eye(20 * d, 5, 7, 8);
        break;
      }
      case 'marbles':
        a.pupil = 0.67;
        pair(18, 13.4, 13.4, 'ring', 'shine');
        break;
      case 'dreamer':
        a.pupil = 0.51;
        pair(17, 14, 14, 'round', 'spiral');
        break;
      case 'raccoon':
        pair(18.5, 8.5, 9.8, 'round', 'ink', -0.14);
        break;
      case 'buttons':
        pair(16, 12.4, 12.2, 'round', 'button');
        break;
      case 'visor':
        a.pace = 0.72;
        eye(0, 0, 24, 10, 'almond', 'scanner');
        break;
      case 'glow':
        pair(18, 5 + r() * 2, 10, 'dot', null, -0.15);
        break;
      case 'hollow':
        pair(17, 14.4, 14, 'round', 'hollow', 0.04, -1);
        break;
      case 'wink':
        eye(-17, 0, 14, 16, 'round', 'shine');
        eye(17, 1, 11, 7, 'happy');
        a.pupil = 0.69;
        break;
      case 'moons':
        pair(17, 13, 16, 'oval', 'moon', 0.12, -2);
        break;
      case 'periscope':
        eye(-18, 1, 7, 9, 'box');
        eye(13, -3, 17, 17, 'round', 'radial');
        a.brow = 'up';
        a.pupil = 0.42;
        break;
      case 'bubbles':
        pair(14, 12, 12, 'round', 'shine', 0.1, 7);
        eye(-11, -13, 7, 7);
        eye(11, -13, 7, 7);
        a.pupil = 0.55;
        break;
      case 'pins':
        pair(22, 7, 7, 'round', 'target', 0, -2);
        a.brow = 'up';
        break;
      case 'diamond':
        pair(16, 14, 16, 'kite', 'ink', 0, -1);
        break;
      case 'eclipse':
        eye(0, -2, 21, 21, 'round', 'moon');
        a.lashes = true;
        break;
      case 'round':
        pair(17, 15.7, 16.9, 'round', 'ink', 0, -2);
        a.pupil = 0.47;
        break;
    }
    if (
      !a.tears &&
      [
        'hollow',
        'stitches',
        'dreamer',
        'buttons',
        'pins',
        'moons',
        'beads',
        'moth',
        'saucer',
        'suspicious',
        'sleepy',
        'wild',
      ].includes(role) &&
      r() < 0.53
    )
      a.tears = pick('both', 'left', 'right');
    // The pair is inherited together, then each lid settles a little differently.
    const spacing = 0.88 + r() * 0.21,
      squeeze = 0.76 + r() * 0.44;
    for (const e of a.sockets) {
      e.ry *= squeeze;
      e.rx *= 0.92 + r() * 0.14;
      e.slope += e.side * (r() - 0.5) * 0.2;
      if (!a.frames && a.sockets.length === 2) {
        e.x = e.side * Math.max(Math.abs(e.x) * spacing, e.rx + 0.6);
      }
    }
    // Keep eyes inside the charcoal when the face follows a pointer at full reach.
    for (const e of a.sockets) {
      e.x = Math.sign(e.x) * Math.min(Math.abs(e.x), 37 - e.rx);
      e.y = Math.min(e.y, 19 - e.ry);
    }
    a.pupil *= 0.82 + r() * 0.32;
    a.pace *= 0.77 + r() * 0.5;
    if (a.role === 'stitches' && r() < 0.5)
      for (const e of a.sockets) {
        e.x *= -1;
        e.side *= -1;
      }
    return a;
  }

  // A thin sheet under the moving eyes. The ink runs from the eyelid,
  // so the marks follow each glance and stay put through a blink.
  function shadows(a, pixels) {
    const k = Math.max(0.56, Math.min(6, pixels / 100));
    const c = Pencil.sheet(100 * k, 90 * k);
    c.scale(k / 3, k / 3);
    c.translate(150, 135);
    const pen = new Sketch(c, random(a.eyeSeed));
    const stain = a.light ? [54, 35, 48] : [18, 12, 25];
    const black = [28, 23, 27],
      bone = [246, 231, 202];
    for (const e of a.sockets) {
      const x = e.x * 3,
        y = e.y * 3,
        rx = e.rx * 3,
        ry = e.ry * 3;
      const run =
        a.tears === 'both' ||
        (a.tears === 'left' && x < 0) ||
        (a.tears === 'right' && x > 0) ||
        (a.tears === 'centre' && y === 0);
      const heavy =
        run ||
        [
          'sleepy',
          'hollow',
          'sleepless',
          'stitches',
          'ragdoll',
          'raccoon',
          'dreamer',
          'glow',
          'round',
        ].includes(a.role);
      const area = pen.blobPts(x, y + ry * 0.3, rx + pen.jr(6, 13), ry + pen.jr(6, 11), e.slope, 0.38);
      pen.setInk(stain);
      pen.inkFill(area, heavy ? 0.24 : 0.11);
      if (!a.crowd) {
        pen.washFill(area, stain, { layers: 2, alpha: heavy ? 0.14 : 0.05, bleed: 1.75, blooms: false });
        if (heavy) pen.scribbleFill(area, pen.jr(2.4, 4), 0.48);
      }
      if (a.role === 'raccoon' || a.role === 'glow') pen.inkFill(area, 0.88);
      if (a.cheek && Math.abs(x) > 19 && y >= -10 && !run) {
        const blush = pen.blobPts(81 * e.side, Math.min(63, y + ry + 12), 21, 11, -0.16 * e.side, 0.52);
        pen.setInk([184, 67, 48]);
        pen.inkFill(blush, 0.34);
        if (!a.crowd) pen.hatchFill(blush, 3, -0.88, 0.5, 1.35);
      }
      if (run) {
        const top = y + ry * 0.55;
        const reach = Math.max(top + 13, pen.jr(72, 103) - Math.abs(x) * 0.17);
        const drift = pen.jr(-5, 5);
        const end = x + drift + pen.jr(-4, 4);
        const width = pen.jr(6, 12);
        const tear = [
          [x - width, top],
          [x + width, top - 4],
          [x + width * 0.62 + drift, top + 9],
          [end + width * 0.29, reach - 5],
          [end + width * 0.55, reach + 2],
          [end, reach + 5],
          [end - width * 0.45, reach + 2],
          [x - width * 0.57 + drift, top + 12],
        ];
        pen.setInk(black);
        pen.inkFill(tear, 0.78);
        pen.stroke(
          [
            [x, top],
            [x + drift, top + 12],
            [end, reach],
          ],
          width,
          { ghost: true, amp: 3.2, alpha: 0.84 },
        );
        pen.sline(
          [
            [x - width, top],
            [x - width * 0.67 + drift, top + 11],
            [end - 4, reach + 3],
          ],
          1.37,
          0.85,
        );
        if (!a.crowd) {
          pen.hatchFill(tear, 2.1, -0.34, 0.66);
          pen.sline(
            [
              [x + 2, top + 6],
              [end + 1, reach - 5],
            ],
            1.34,
            0.6,
            pen.paperA(0.38),
          );
          for (let i = 0; i < 9; i++)
            dot(
              c,
              end + pen.jr(-9, 9),
              reach + pen.jr(-4, 12),
              pen.jr(0.5, 2.05),
              pen.jr(0.8, 2.1),
              '#2b19297c',
            );
        }
      }
      // Rest the pencil below the eye, stopping short of a full circle.
      pen.setInk(a.light ? black : bone);
      if (!a.crowd && masks[e.shape] && e.shape !== 'lid') {
        const rim = pen.blobPts(x, y, rx + 2, ry + 2, e.slope, 0.48);
        pen.broken(rim, 2.2, { alpha: 0.46, ghost: true });
      }
      if (heavy || pen.chance(0.36)) {
        for (let i = 0; i < (heavy ? 3 : 1); i++) {
          const arc = [];
          for (let j = 0; j <= 13; j++) {
            const t = pen.jr(0.14, 0.28) + j * 0.17;
            arc.push([x + (rx + 3 + i * 3) * Math.cos(t), y + (ry + 5 + i * 4) * Math.sin(t)]);
          }
          pen.sline(arc, pen.jr(0.9, 2.3), pen.jr(0.18, 0.58));
        }
      }
      if (a.brow) {
        const by = y - ry - 14;
        const rise = a.brow === 'sad' ? 14 : a.brow === 'down' ? -15 : 0;
        const w = a.brow === 'flat' ? 37 : pen.jr(17, 29);
        const bow = a.brow === 'up' ? 11 : pen.jr(-3, 4);
        const brow = [
          [x - w * e.side, by - rise],
          [x - w * 0.44 * e.side, by - bow - rise * 0.42],
          [x, by - bow],
          [x + 0.61 * w * e.side, by + rise * 0.66 - bow * 0.6],
          [x + w * e.side, by + rise],
        ];
        // Preserve the irregular pressure of the drawn brow on its own slip.
        const layer = Pencil.sheet(32 * k, 21 * k);
        layer.scale(k / 3, k / 3);
        layer.translate(48 - x, 31.5 - by);
        const brush = new Sketch(layer, random(a.eyeSeed + e.variant));
        brush.setInk(a.light ? black : bone);
        brush.stroke(brow, a.brow === 'flat' ? 9 : 5.7, { alpha: 0.98, ghost: true, over: 3 });
        brush.sline(brow, 2, 0.75);
        e.brow = layer.canvas;
      }
    }
    return c.canvas;
  }

  // Author the lids in an eye-local unit square. Keep the irises behind
  // them as the actor looks up, down or sideways.
  const masks = {
    kite: new Path2D('M0 -1 L1 0 .04 1 -1 .04Z'),
    almond: new Path2D('M-1 0 Q-.18 -1.87 1 -.24 Q.17 1.77 -1 0Z'),
    angry: new Path2D('M-1 -.21 L.97 -.89 C1.14 .76 .51 1.09 -.13 .94 Q-.99 .68 -1 -.21Z'),
    sad: new Path2D('M-1 -.7 Q.38 -1.36 1 -.12 C.95 1.35 -1.34 1.35 -1 -.7Z'),
    box: new Path2D(
      'M-.98 -.6 Q-1 -1 -.56 -1 L.65 -.98 Q1 -.97 1 -.58 L.97 .69 Q.95 1 .57 .98 L-.69 1 Q-1 .95 -.99 .55Z',
    ),
    oval: new Path2D('M0 -1 C1.23 -1 1.35 .98 .03 1 C-1.42 1 -1.2 -1 0 -1Z'),
    lid: new Path2D('M-1 -.15 L1 -.19 Q.92 1.04 0 .99 Q-1 1 -1 -.15Z'),
  };

  const moon = new Path2D('M.33 -.76 C-.41 -.57 -.44 .48 .54 .65 A.83 .83 0 1 1 .33 -.76Z');
  const maskRound = new Path2D();
  maskRound.arc(0, 0, 1, 0, TAU);
  function circle(c, x, y, rx, ry, col, width) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.strokeStyle = col;
    c.lineWidth = width;
    c.stroke();
  }
  function gaze(c, a, e, gx, gy, blink, fear, night, time) {
    const { x, y, rx, ry, shape, iris, side, variant, slope } = e;
    const flip = ['angry', 'sad', 'almond'].includes(shape) ? side || 1 : 1;
    const co = Math.cos(slope),
      si = Math.sin(slope);
    const dx = (gx * co + gy * si) * flip,
      dy = gy * co - gx * si;
    const light = (a.light || (a.coat === 'patch' && side > 0)) && a.role !== 'glow';
    const chalk = light && night < 0.48 ? dark : pale;
    c.save();
    c.translate(x, y);
    c.rotate(slope);
    const life = a.life;
    const raise = side < 0 ? life.left : life.right;
    const grumpy = life.nature === 'grumpy';
    if (e.brow || grumpy || raise > 1.4) {
      c.save();
      c.translate(0, -ry - 4.65 - raise);
      c.rotate(side * (0.053 * raise - (grumpy ? 0.29 : 0)));
      if (e.brow && night < 0.55) c.drawImage(e.brow, -16, -10.5, 32, 21);
      else {
        const w = Math.min(9, rx * 0.65 + 1);
        if (!grumpy && !e.brow) c.globalAlpha = Math.min(1, (raise - 1.4) / 1.6);
        line(c, [-w, 1, 0.6, grumpy ? -0.1 : -2, w, 0.4], grumpy ? 2.25 : 1.42, chalk);
      }
      c.restore();
    }
    // Closed lids have weight, even on a face with pinhead eyes.
    if (blink > 0.86) {
      line(c, [-rx * 0.78, -1, 0, 1.3, rx * 0.83, -1.7], 2.1, chalk);
      c.restore();
      return;
    }
    const open = 1 - blink;
    const happy = shape === 'happy' && fear < 0.32;
    const small = shape === 'dot';
    const extra = shape === 'box' && a.role === 'suspicious' ? 1.1 : 0.17;
    c.scale(rx * (1 + fear * 0.06) * flip, ry * (1 + fear * extra) * open);
    const spec = Pencil.eyes[variant];
    // Cut across the white and the pupil together. The iris keeps its shape
    // under a heavy lid instead of shrinking into a horizontal ellipse.
    if (!happy && !small && shape !== 'stitch' && shape !== 'lid' && life.lids > 0.045) {
      const rim = -1 + Math.max(0.02, 1.42 * life.lids - 0.034 * raise);
      const half = Math.sqrt(Math.max(0, 1 - rim * rim));
      c.beginPath();
      c.moveTo(-1.35, rim + 0.08);
      c.quadraticCurveTo(0, rim - 0.13, 1.35, rim + 0.04);
      c.lineTo(1.35, 1.35);
      c.lineTo(-1.35, 1.35);
      c.clip();
      line(c, [-half, rim + 0.04, 0, rim - 0.02, half, rim + 0.04], 0.21, dark);
      c.beginPath();
      c.rect(-1.35, rim + 0.055, 2.7, 2.5);
      c.clip();
    }
    if (happy) {
      const p = new Path2D('M-.98 .16 Q-.08 -1.43 1 .15');
      c.lineWidth = 0.42;
      c.strokeStyle = chalk;
      c.stroke(p);
    } else if (shape === 'stitch') {
      line(c, [-0.7, -0.75, 0.71, 0.74], 0.33, chalk);
      line(c, [-0.65, 0.86, 0.61, -0.87], 0.29, chalk);
    } else if (small) {
      dot(c, 0.24 * dx, 0.19 * dy, 1, 1, chalk);
      if (light && night < 0.48) dot(c, 0.24 * dx - 0.22, 0.19 * dy - 0.32, 0.18, 0.18, pale);
    } else {
      const k = Math.max(0.14, Math.min(0.91, a.pupil + night * 0.14 + fear * 0.07 + life.pupil));
      const bound = masks[shape] || maskRound;
      const isHalf = shape === 'lid' && fear < 0.55;
      if (!masks[shape] || (shape === 'lid' && !isHalf)) {
        c.drawImage(spec.white, -1.3, -1.3, 2.6, 2.6);
      } else {
        c.fillStyle = pale;
        c.fill(bound);
        c.strokeStyle = dark;
        c.lineWidth = 0.095;
        c.stroke(bound);
        c.clip(bound);
      }
      const smallY = shape === 'box' && rx > ry * 1.7;
      const tall = shape === 'box' && ry > rx * 1.55;
      const px = dx * (smallY ? 0.59 : iris === 'slit' ? 0.52 : 0.94 - k);
      const py =
        dy * (tall ? 0.53 : iris === 'slit' ? 0.21 : 0.96 - k) * (isHalf ? 0.55 : 1) + (isHalf ? 0.25 : 0);
      if (iris === 'hollow') {
        c.translate(dx * 0.09, dy * 0.1);
        c.drawImage(spec.black, -0.98, -0.98, 1.96, 1.96);
        circle(c, dx * 0.14, dy * 0.14, 0.57, 0.6, '#ab9c816b', 0.033);
        dot(c, dx * 0.41, dy * 0.46, 0.08, 0.105, pale);
      } else if (iris === 'moon') {
        c.translate(dx * 0.21, dy * 0.16);
        c.rotate(gx * 0.18);
        c.fillStyle = dark;
        c.fill(moon);
      } else if (iris === 'target') {
        c.translate(dx * 0.31, dy * 0.3);
        dot(c, 0, 0, 0.61, 0.61, dark);
        dot(c, 0, 0, 0.26, 0.26, pale);
      } else if (iris === 'button') {
        c.translate(dx * 0.12, dy * 0.12);
        c.rotate(variant + 0.3 * gx);
        dot(c, 0, 0, 0.81, 0.81, dark);
        circle(c, 0, 0, 0.67, 0.67, '#b7ac95', 0.05);
        for (const x of [-0.24, 0.24]) for (const y of [-0.24, 0.24]) dot(c, x, y, 0.113, 0.113, pale);
      } else if (iris === 'scanner') {
        dot(c, dx * 0.54, dy * 0.19, 0.28, 0.84, dark);
        dot(c, dx * 0.54 - 0.11, dy * 0.19 - 0.35, 0.06, 0.12, pale);
      } else if (iris === 'slit') {
        c.translate(px, py);
        c.scale(0.75 + night * 0.52 + life.pupil * 2.1, 1);
        c.fillStyle = dark;
        c.fill(new Path2D('M0 -.9 Q.69 0 0 .95 Q-.69 0 0 -.9Z'));
        dot(c, -0.11, -0.33, 0.065, 0.13, pale);
      } else if (iris === 'spiral') {
        c.translate(dx * 0.12, dy * 0.12);
        c.rotate(Math.sin((time * TAU) / 4 + variant) * 1.6);
        c.beginPath();
        for (let i = 0; i < 48; i++) {
          const theta = i * 0.315,
            rad = 0.012 + 0.017 * i;
          c.lineTo(Math.cos(theta) * rad, Math.sin(theta) * rad);
        }
        c.strokeStyle = dark;
        c.lineWidth = 0.154;
        c.stroke();
      } else if (iris === 'shine' || iris === 'star' || iris === 'owl' || iris === 'radial') {
        const glint = iris === 'star';
        if (iris === 'radial' || iris === 'owl') {
          circle(c, px, py, k + 0.09, k + 0.09, '#443b2d', 0.055);
          circle(c, px, py, k + 0.19, k + 0.19, '#9b8c74', 0.057);
        }
        c.translate(px, py);
        c.scale(k, k);
        dot(c, 0, 0, 1, 1, dark);
        if (glint) {
          c.fillStyle = pale;
          c.fill(new Path2D('M-.18 -.99 L.01 -.36 .56 -.18 .01 .01 -.18 .62 -.37 .01 -1 -.18 -.37 -.36Z'));
        } else dot(c, -0.31, -0.36, 0.13, 0.14, pale);
        dot(c, 0.42, 0.27, 0.066, 0.068, pale);
      } else {
        const pr = smallY ? 0.33 : k * 1.08,
          ph = tall ? 0.36 : k * 1.08;
        c.drawImage(spec.black, px - pr, py - ph, pr * 2, ph * 2);
      }
    }
    c.restore();
    // Lenses and lashes stay fixed to the skull.
    if (a.frames) {
      c.save();
      c.translate(x, y);
      c.scale(rx + 3.3, ry + 3.8);
      c.lineWidth = 0.14;
      c.strokeStyle = chalk;
      c.stroke(masks[a.frames] || maskRound);
      c.restore();
      line(c, [x + side * 15, y, side * 43, y - 4], 1.9, chalk);
      if (side > 0) line(c, [-3, -1, 0, -2.5, 3, -1], 1.9, chalk);
    }
    if (a.lashes) {
      for (let j = 0; j < 3; j++) {
        const s = side * (j + 1);
        line(c, [x + s * 2, y - ry * 0.68, x + s * 4, y - ry - 4 + j], 1.6, chalk);
      }
    }
    if (shape === 'lid' && fear < 0.55) {
      line(c, [x - 12, y - ry * open * 0.18 - 4, x + 10, y - ry * open * 0.18 - 4.9], 1.55, chalk);
    }
  }

  function face(c, a, gx, gy, blink, surprise, night, near, time) {
    const col = a.light && night < 0.48 ? dark : pale;
    const lip = (path, fill, weight = 1.6) => {
      const curve = new Path2D(path);
      if (fill) {
        c.fillStyle = fill;
        c.fill(curve);
      }
      if (weight) {
        c.lineWidth = weight;
        c.strokeStyle = col;
        c.stroke(curve);
      }
    };
    c.translate(gx * 5, gy * 4.5 + a.offset - 2.6 * surprise);
    c.globalAlpha = 1 - night;
    c.drawImage(a.shadows, -50, -45, 100, 90);
    c.globalAlpha = 1;
    for (const eye of a.sockets) {
      // The stitched eye has no eyelid. Some pairs close unevenly.
      const close = eye.shape === 'stitch' ? 0 : Math.min(1, blink * (1 + eye.side * a.stagger));
      gaze(c, a, eye, gx, gy, close, surprise, night, time);
    }
    const y = a.my;
    c.translate(0, y);
    const smile = a.life.smile;
    if (smile > 0.02) {
      c.translate(smile * Math.sin(time * TAU * 2.5 + a.stagger) * 0.59, 0);
      c.transform(1 + 0.11 * smile, -0.125 * smile * a.mirror, 0, 1, 0, 0);
    }
    if (a.mouth === 'dot' && surprise <= 0.36) {
      const spread = Math.max(0, Math.min(1, smile * 1.35));
      const size = 2.3 + surprise * 2.9;
      const h = size * (1.12 - spread);
      dot(c, 0, 0, size + 2 * spread, h, col);
      dot(c, 0, 0, size * 0.66 + spread, h * 0.69, dark);
      if (spread > 0.11)
        line(
          c,
          [-8 * spread, -1.7 * spread, -3 * spread, 0.8 * spread, 1, 1.4 * spread, 8 * spread, -2.8 * spread],
          1.2,
          col,
        );
    } else if (surprise > 0.36) {
      const size = 2.3 + surprise * 2.9;
      dot(c, 0, 0, size, size * (1.12 + 0.32 * surprise), col);
      dot(c, 0, 0, size * 0.66, size * (0.77 + 0.3 * surprise), dark);
    } else {
      switch (a.mouth) {
        case 'tongue':
          lip('M-3 -1 Q-3 7 1 7 Q5 7 4 -1Z', '#99544a', 1.25);
          line(c, [0.65, 0.3, 0.5, 3], 0.65, '#a84141');
          lip('M-8 -3 Q-2 1 8 -2', null, 2.1);
          break;
        case 'tooth':
          lip('M-2 -1 L-1 5 4 5 4 0Z', pale, 0.8);
          lip('M-10 -3 Q-2 2 10 -3');
          break;
        case 'laugh':
          lip('M-10 -4 Q1 -1 10 -5 Q9 8 0 8 Q-9 7 -10 -4Z', dark, 2);
          lip('M-6 4 Q0 -1 6 4 Q1 9 -6 4Z', '#95534b', 0);
          break;
        case 'buck':
          lip('M-6 -1 L-5 5 5 5 6 -1Z', pale, 1);
          line(c, [0, 0, 0.2, 6], 0.86, dark);
          lip('M-10 -3 Q-5 1 0 -2 Q4 1 10 -3');
          break;
        case 'whistle':
          lip('M-5 -3 Q7 -5 1 -.4 Q6 3 -4 3', null, 2);
          break;
        case 'muzzle':
          lip('M-6 -4 Q0 -7 6 -4 Q0 5 -6 -4Z', col);
          lip('M0 -1 Q0 7 -9 3 M0 -1 Q1 7 9 3');
          break;
        case 'beam':
          lip('M-16 -5 Q-1 -1 15 -5 Q2 12 -16 -5Z', pale, 1.1);
          for (let i = -2; i <= 2; i++) line(c, [i * 4.4, -2, i * 4.1, 3 - i * i * 0.85], 0.86, dark);
          break;
        case 'beak':
          lip('M-5 -2 Q-1 -5 5 -2 L0 4Z', '#bb9655', 1);
          break;
        case 'crooked':
          lip('M-13 1 Q2 4 14 -5 L8 0 Q4 5 -13 1', dark, 0.81);
          lip('M9 -2 L10 3 12 -3', pale, 0.65);
          break;
        case 'hush':
          lip('M-8 .5 Q-2 -2 7 .1', null, 0.94);
          line(c, [1, -3, 3, 3], 0.83, col);
          line(c, [4, -3, 5, 2], 1.04, col);
          break;
        case 'needles':
          lip('M-12 -3 Q-4 0 12 -4 L10 3 Q1 6 -11 2 Z', dark, 0.79);
          for (let i = -2; i < 3; i++)
            lip('M' + (4 * i - 2) + ' -2 l3.6 -.2 -1.5 ' + (i % 2 ? 3 : 5) + 'Z', pale, 0);
          break;
        case 'grit':
          line(c, [-8, 2, -5, -2, -2, 1, 1, -2, 4, 1, 7, -2], 1.6, col);
          break;
        case 'cat':
          line(c, [-3, -6, 0, -3, 3, -6, -3, -6], 2, col);
          line(c, [-6, 0, -3, 1, 0, -2, 3, 1, 6, 0], 1.6, col);
          for (const d of [-1, 1])
            for (let i = 0; i < 3; i++) line(c, [22 * d, -5 + i * 4, 50 * d, -9 + i * 9], 1.18, col);
          break;
        case 'grin':
          lip('M-13 -2 Q-6 2 0 1.5 Q11 1 15 -5', null, 1.22);
          line(c, [13, -6, 16, -4], 0.9, col);
          break;
        case 'worry':
          lip('M-9 1 Q-2 -3 3 -2 L7 .5 11 0', null, 1.18);
          break;
        case 'line':
          line(
            c,
            [
              -7,
              0.5 - 2 * smile,
              -3,
              -0.4 + 2.8 * smile,
              1,
              1.9 * smile,
              4,
              0.78 * smile,
              7,
              -0.7 - 1.6 * smile,
            ],
            1.2,
            col,
          );
          break;
        case 'tiny':
          line(c, [-3, -1, 0, 1.3, 3, -1], 1.75, col);
          break;
        case 'v':
          line(c, [-5, -2, 0, 1, 5, -2], 1.75, col);
          break;
        case 'fang':
          lip('M-7 0 L-5 4 -3 .4 M4 .2 L5 3 6 0', pale, 0.8);
          lip('M-10 -.6 Q-2 1.3 10 -.6', null, 1.3);
          break;
        case 'seam':
          line(c, [-11, -2, 1, 0, 12, -2], 1.6, col);
          for (let i = -2; i <= 2; i++)
            line(c, [4 * i - 1, -3 + Math.sin(i), 4 * i + 1.6, 2 - Math.abs(i) * 0.45], 0.87, col);
          break;
      }
    }
    if (smile > 0.38 && surprise < 0.36 && ['worry', 'tiny', 'fang', 'v', 'line', 'dot'].includes(a.mouth)) {
      const corner = a.mouth === 'tiny' || a.mouth === 'v' ? 4 : a.mouth === 'fang' ? 10 : 7;
      line(c, [corner, -1, corner + 1, -2.8 * smile, corner + 2.6, -2 * smile], 1.1, col);
    }
    if (near > 0.71) {
      for (const d of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const x = d * (21 + i * 3.1);
          line(c, [x, -5, x - 1.9, -1.7], 1.55, a.light ? '#76442d9a' : '#d6ac9296');
        }
    }
  }
  return { make, casting, face, roles, shadows };
})();
