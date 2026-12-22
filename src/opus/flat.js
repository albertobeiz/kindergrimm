import { blend, clamp, place, ring, tau } from './kit.js';

// The flat hand. No outlines and no gradients: every ink has two tones, one in
// the sun and one in the shade, and the sun is the same one that lights solid.js.
const shade = 0.42;

function grain(ink) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const c = canvas.getContext('2d');
  const image = c.createImageData(384, 384);
  for (let i = 0; i < image.data.length; i += 4) {
    const n = Math.random();
    const light = n > 0.5;
    image.data.set(light ? [255, 250, 235] : ink, i);
    image.data[i + 3] = Math.abs(n - 0.5) ** 8 * (light ? 9000 : 6000);
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

// ---- outlines, in cells, seen straight from the front ----

const length = (m, i) => Math.hypot(m[i], m[i + 1], m[i + 2]);

function ellipse(c, m, p, r) {
  const [x, y] = place(m, p);
  const a = [m[0] * r[0], m[3] * r[1], m[6] * r[2]],
    b = [m[1] * r[0], m[4] * r[1], m[7] * r[2]];
  let e = 0,
    f = 0,
    g = 0;
  for (let i = 0; i < 3; i++) {
    e += a[i] * a[i];
    f += a[i] * b[i];
    g += b[i] * b[i];
  }
  const mid = (e + g) / 2,
    span = Math.hypot((e - g) / 2, f);
  c.ellipse(
    x,
    y,
    Math.sqrt(mid + span),
    Math.sqrt(Math.max(0, mid - span)),
    Math.atan2(2 * f, e - g) / 2,
    0,
    tau,
  );
}

function polygon(c, points) {
  c.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
  c.closePath();
}

// The outline of a convex solid is the farthest point in every direction.
function hull(c, m, farthest, n = 44) {
  polygon(
    c,
    Array.from({ length: n }, (_, i) => {
      const x = Math.cos((i / n) * tau),
        y = Math.sin((i / n) * tau);
      return place(m, farthest(m[0] * x + m[1] * y, m[3] * x + m[4] * y, m[6] * x + m[7] * y));
    }),
  );
}

const outline = {
  ball(c, { p, r, corner, j: { m } }) {
    if (corner === 2) return ellipse(c, m, p, r);
    const q = corner / (corner - 1);
    hull(c, m, (...d) => {
      const h = d.reduce((sum, x, i) => sum + Math.abs(x * r[i]) ** q, 0) ** (1 / q);
      return d.map((x, i) => p[i] + r[i] * Math.sign(x) * (Math.abs(x * r[i]) / h) ** (q - 1));
    });
  },
  turned(c, { p, profile, deep, convex, j: { m } }) {
    if (convex)
      return hull(c, m, (x, y, z) => {
        const flat = Math.hypot(x, z * deep) || 1e-6;
        let best = -Infinity,
          at;
        for (const ring of profile) {
          const far = ring[0] * flat + ring[1] * y;
          if (far > best) [best, at] = [far, ring];
        }
        return [p[0] + (at[0] * x) / flat, p[1] + at[1], p[2] + (at[0] * z * deep * deep) / flat];
      });
    // A waist is only ever seen from the side.
    const tilt = Math.hypot(m[3], m[4]) || 1;
    const nx = (m[4] / tilt) * length(m, 0),
      ny = (-m[3] / tilt) * length(m, 0);
    const side = (s) =>
      profile.map(([r, y]) => {
        const [cx, cy] = place(m, [p[0], p[1] + y, p[2]]);
        return [cx + s * r * nx, cy + s * r * ny];
      });
    polygon(c, [...side(1), ...side(-1).reverse()]);
  },
  cap: (c, { p, r, wide, j: { m } }) => ellipse(c, m, p, [r * Math.sin(wide), r * Math.sin(wide), 0]),
  slab(c, { p, outline, j: { m } }) {
    polygon(
      c,
      outline.map(([x, y]) => place(m, [p[0] + x, p[1] + y, p[2]])),
    );
  },
  lid(c, { p, r, up, j: { m } }) {
    const [x, y] = place(m, p),
      s = length(m, 3);
    const nx = (m[3] / s) * up,
      ny = (m[4] / s) * up,
      nz = (m[5] / s) * up;
    const a = Math.atan2(ny, nx);
    c.arc(x, y, r * s, a - Math.PI / 2, a + Math.PI / 2);
    c.ellipse(
      x,
      y,
      r * s * Math.abs(nz),
      r * s,
      a,
      Math.PI / 2,
      nz < 0 ? -Math.PI / 2 : 1.5 * Math.PI,
      nz < 0,
    );
  },
};

function cut(c, part, ink, slim = 0) {
  c.beginPath();
  if (part.type === 'tube') {
    const { m } = part.j;
    part.line.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...place(m, q).slice(0, 2)));
    c.lineWidth = 2 * (part.r - slim) * length(m, 0);
    c.strokeStyle = ink;
    return c.stroke();
  }
  outline[part.type](c, part);
  c.fillStyle = ink;
  c.fill();
}

// Which side of a turned part looks at us, as a u coordinate.
function paint(c, part) {
  const { p, type, r, deep = type === 'ball' ? r[2] / r[0] : 1 } = part,
    { m } = part.j;
  const middle = Math.atan2(m[2] / length(m, 0), m[8] / length(m, 6)) / tau;
  for (const { ink, points } of part.paint) {
    c.beginPath();
    for (const turn of [-1, 0, 1]) {
      let seen = false;
      const shape = points.map(([u, v]) => {
        const at = u + turn - middle;
        if (Math.abs(at) < 0.25) seen = true;
        const a = (clamp(at, -0.25, 0.25) + middle) * tau;
        const [radius, y] = ring(part, v);
        return place(m, [p[0] + radius * Math.sin(a), p[1] + y, p[2] + radius * deep * Math.cos(a)]);
      });
      if (seen) polygon(c, shape);
    }
    c.fillStyle = ink;
    c.fill();
  }
}

// ---- doors ----

// A door turns on its hinge and folds away at the end. solid.js turns the same ones.
export const swing = ({ door }) => ({ turn: (1 - door) * 1.5, size: clamp(door * 3) });

export function panel(c, { left, y, w, h, outline, motif }) {
  c.save();
  c.beginPath();
  polygon(c, outline);
  c.clip();
  c.fillStyle = motif.ground;
  c.fillRect(left, y, w, h);
  for (const [ink, points] of motif.shapes) {
    c.beginPath();
    polygon(
      c,
      points.map(([u, v]) => [left + u * w, y + v * h]),
    );
    c.fillStyle = ink;
    c.fill();
  }
  c.restore();
}

export function create(canvas) {
  const c = canvas.getContext('2d');
  const shadows = document.createElement('canvas').getContext('2d');
  let ratio, texture;

  // Everything at the same depth shares one scale and one offset.
  function plane(ctx, { unit, eye }, z) {
    const f = eye.far / (eye.far + z),
      k = unit * ratio;
    ctx.setTransform(k * f, 0, 0, -k * f, k * eye.x * (1 - f), -k * eye.y * (1 - f));
    return f;
  }

  function wall(ctx, tile) {
    ctx.beginPath();
    polygon(ctx, tile.outline);
  }

  function horizon({ eye }, tile) {
    return eye.y + ((tile.y - eye.y) * eye.far) / (eye.far + tile.deep);
  }

  const silhouette = (ctx, { parts }) => {
    for (const part of parts) if (!part.plain && part.only !== 'solid') cut(ctx, part, ctx.fillStyle);
  };

  // The frame and the character both stop the sun. Work out where their shadows
  // fall on the back wall, then on the floor.
  function cast(cabinet, tile) {
    const { sun, eye, unit } = cabinet,
      { creature, deep } = tile;
    const back = horizon(cabinet, tile),
      [a, b] = sun,
      s = shadows;
    const under = (above) => {
      plane(s, cabinet, 0);
      s.save();
      wall(s, tile);
      s.clip();
      s.beginPath();
      s.rect(tile.x - tile.w, back - 0.005, tile.w * 2, above ? tile.h : tile.y - back);
      s.clip();
    };
    const z = creature ? -creature.stand.z : 0,
      gap = deep - z;

    under(true);
    plane(s, cabinet, deep);
    s.translate(-a * deep, -b * deep);
    s.beginPath();
    s.rect(tile.x - 9, tile.y - 9, 18, 18);
    polygon(s, tile.outline);
    s.fill('evenodd');
    if (creature) {
      plane(s, cabinet, deep);
      s.translate(-a * gap, -b * gap);
      silhouette(s, creature);
    }
    s.restore();

    under(false);
    const f = eye.far / (eye.far + deep),
      on = (x) => eye.x + (x - eye.x) * f;
    s.beginPath();
    s.rect(tile.x - 9, tile.y - 9, 18, 18);
    const { left, right } = tile;
    polygon(s, [
      [left, tile.y],
      [right, tile.y],
      [on(right - a * deep), back],
      [on(left - a * deep), back],
    ]);
    s.fill('evenodd');
    if (creature) {
      const near = eye.far / (eye.far + z),
        x = creature.stand.x;
      const foot = eye.y + (tile.y - eye.y) * near,
        rise = (back - foot) / (b * gap);
      const start = eye.x + (x - eye.x) * near - f * x;
      const lean = (on(x - a * gap) - f * x - start) / (b * gap),
        k = unit * ratio;
      s.setTransform(k * f, 0, k * lean, -k * rise, k * (start - lean * tile.y), -k * (foot - rise * tile.y));
      silhouette(s, creature);
    }
    s.restore();
  }

  function character({ sun, inks }, creature) {
    const parts = creature.parts.filter(({ only }) => only !== 'solid');
    const [a, b] = sun;
    const depth = (part) => {
      const { p, profile, j } = part;
      const y = part.type === 'turned' ? p[1] + (profile[0][1] + profile[profile.length - 1][1]) / 2 : p[1];
      return place(j.m, [p[0], y, p[2]])[2] + part.key * length(j.m, 0);
    };
    for (const part of parts) part.z = depth(part);
    for (const part of parts.sort((p, q) => p.j.layer - q.j.layer || p.z - q.z)) {
      const { r, profile, plain, type, ink } = part;
      if (type === 'tube' && r * c.getTransform().a > 5) {
        // The lit side is the same line again, a little thinner and nearer to the sun.
        const near = 0.5 * r * length(part.j.m, 0);
        cut(c, part, blend(ink, inks.night, shade));
        c.save();
        c.translate(a * near, b * near);
        cut(c, part, ink, 0.5 * r * Math.hypot(a, b));
        c.restore();
        continue;
      }
      cut(c, part, ink);
      if (type === 'tube' || plain) continue;
      const size =
        length(part.j.m, 0) *
        (type === 'slab' ? 0.09 : Math.max(...(r?.length ? r : (profile ?? [[r]]).map(([x]) => x))));
      if (size * c.getTransform().a < 5) continue;
      c.save();
      c.beginPath();
      outline[type](c, part);
      c.clip();
      if (part.paint.length) paint(c, part);
      c.beginPath();
      c.translate(a * size * 0.5, b * size * 0.5);
      c.rect(-99, -99, 198, 198);
      outline[type](c, part);
      c.fillStyle = inks.night;
      c.globalAlpha = shade;
      c.fill('evenodd');
      c.restore();
    }
  }

  function door(tile, night) {
    const { turn, size } = swing(tile),
      edge = tile.hinge < 0 ? tile.left : tile.right;
    c.save();
    c.translate(edge, 0);
    c.scale(Math.cos(turn) * size, 1);
    c.translate(-edge, 0);
    panel(c, tile);
    c.beginPath();
    polygon(c, tile.outline);
    c.fillStyle = night;
    c.globalAlpha = shade * Math.sin(turn);
    c.fill();
    c.restore();
  }

  return {
    size(w, h, dpr) {
      ratio = dpr;
      for (const layer of [canvas, shadows.canvas]) {
        layer.width = Math.round(w * dpr);
        layer.height = Math.round(h * dpr);
      }
      for (const ctx of [c, shadows]) ctx.lineCap = ctx.lineJoin = 'round';
    },
    load() {},
    add() {},
    dispose() {},
    draw(cabinet) {
      const { inks, tiles } = cabinet;
      texture ??= c.createPattern(grain([30, 20, 60]), 'repeat');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = inks.frame;
      c.fillRect(0, 0, canvas.width, canvas.height);
      shadows.setTransform(1, 0, 0, 1, 0, 0);
      shadows.clearRect(0, 0, canvas.width, canvas.height);
      shadows.fillStyle = inks.night;
      const open = tiles.filter((tile) => tile.door < 1);
      for (const tile of open) {
        const back = horizon(cabinet, tile);
        plane(c, cabinet, 0);
        c.save();
        wall(c, tile);
        c.clip();
        c.fillStyle = tile.wall;
        c.fillRect(tile.x - tile.w, tile.y - 1, tile.w * 2, tile.h + 2);
        c.fillStyle = blend(tile.wall, inks.night, 0.17);
        c.fillRect(tile.x - tile.w, tile.y - 1, tile.w * 2, back - tile.y + 1);
        c.restore();
        cast(cabinet, tile);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = shade;
      c.drawImage(shadows.canvas, 0, 0);
      c.globalAlpha = 1;
      for (const tile of open) {
        c.save();
        // Horns and hats may stick out, but not through a door.
        if (tile.door > 0) {
          plane(c, cabinet, 0);
          wall(c, tile);
          c.clip();
        }
        plane(c, cabinet, -tile.creature.stand.z);
        character(cabinet, tile.creature);
        c.restore();
      }
      plane(c, cabinet, 0);
      for (const tile of tiles) if (tile.door > 0) door(tile, inks.night);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = texture;
      c.fillRect(0, 0, canvas.width, canvas.height);
    },
  };
}
