'use strict';
// The original DrawAI hand, ported from kengocodes/cyber-crowd.
// Keep the original pencil scale (300 units across the head) so the dry
// edge, overshoot, and grain have the same weight as in the early drawings.
// Classic script for both the studio and the self-contained crowd.
window.Sketch = (() => {
  const TAU = Math.PI * 2;
  const PAPER = '#f6f1e5';
  const PR = [246, 241, 229];
  const INK = [31, 29, 26];

  const smooth = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));

  // ---------------- pure geometry ----------------
  function resample(pts, step) {
    const out = [[pts[0][0], pts[0][1]]];
    let need = step;
    for (let i = 1; i < pts.length; i++) {
      let x0 = pts[i - 1][0],
        y0 = pts[i - 1][1];
      const x1 = pts[i][0],
        y1 = pts[i][1];
      let d = Math.hypot(x1 - x0, y1 - y0);
      while (d >= need && d > 0) {
        const t = need / d;
        x0 += (x1 - x0) * t;
        y0 += (y1 - y0) * t;
        out.push([x0, y0]);
        d = Math.hypot(x1 - x0, y1 - y0);
        need = step;
      }
      need -= d;
    }
    const last = pts[pts.length - 1],
      le = out[out.length - 1];
    if (Math.hypot(last[0] - le[0], last[1] - le[1]) > step * 0.25) out.push([last[0], last[1]]);
    return out;
  }

  function chaikin(pts, closed, it) {
    while (it-- > 0) {
      const out = [],
        n = pts.length;
      if (!closed) out.push(pts[0]);
      const end = closed ? n : n - 1;
      for (let i = 0; i < end; i++) {
        const a = pts[i],
          b = pts[(i + 1) % n];
        out.push(
          [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25],
          [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75],
        );
      }
      if (!closed) out.push(pts[n - 1]);
      pts = out;
    }
    return pts;
  }

  function bbox(pts) {
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }

  return class Sketch {
    constructor(ctx, random) {
      this.ctx = ctx;
      this.j = random;
      this.ink = INK;
    }
    setInk(color) {
      this.ink = color || INK;
    }
    jr(a, b) {
      return a + this.j() * (b - a);
    }
    ri(a, b) {
      return Math.floor(this.jr(a, b + 1));
    }
    chance(p) {
      return this.j() < p;
    }
    inkA(a) {
      return `rgba(${this.ink[0]},${this.ink[1]},${this.ink[2]},${Math.min(1, a)})`;
    }
    colA(c, a) {
      return `rgba(${c[0]},${c[1]},${c[2]},${Math.min(1, a)})`;
    }
    paperA(a) {
      return `rgba(${PR[0]},${PR[1]},${PR[2]},${a})`;
    }

    poly(pts, close) {
      const c = this.ctx;
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      if (close) c.closePath();
    }

    // rot defaults to anything — fine for round blobs, but pass a small
    // one for eccentric shapes or a free spin will stand them on end.
    // wob scales the lumpiness: 1 is a scribbled mass, ~.4 is a shape
    // drawn slowly because it mattered (an eye, a held breath).
    blobPts(cx, cy, rx, ry, rot = this.jr(0, TAU), wob = 1) {
      const ph = this.jr(0, 7),
        n = 16,
        pts = [];
      for (let i = 0; i < n; i++) {
        const t = (i / n) * TAU;
        const m = 1 + (0.17 * Math.sin(t * 2 + ph) + 0.1 * Math.sin(t * 5 + ph * 2.3)) * wob;
        const x = Math.cos(t) * rx * m,
          y = Math.sin(t) * ry * m;
        pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
      }
      return chaikin(pts, true, 1);
    }

    // ---- the graphite stroke: a wobbling ribbon with dry edges ----
    stroke(pts, w, o = {}) {
      if (!pts || pts.length < 2) return;
      const ctx = this.ctx;
      const alpha = o.alpha ?? this.jr(0.68, 0.97);
      const amp = o.amp ?? w * 0.5 + 0.9;
      const taper = o.taper ?? 0.22;
      if (o.over) {
        // overshoots veer off-axis, the way a flick of the wrist does
        pts = pts.slice();
        const a = pts[0],
          b = pts[1];
        const d0 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const f0 = o.over * this.jr(-0.5, 0.5);
        pts[0] = [
          a[0] - ((b[0] - a[0]) / d0) * o.over - ((b[1] - a[1]) / d0) * f0,
          a[1] - ((b[1] - a[1]) / d0) * o.over + ((b[0] - a[0]) / d0) * f0,
        ];
        const y = pts[pts.length - 1],
          z = pts[pts.length - 2];
        const d1 = Math.hypot(y[0] - z[0], y[1] - z[1]) || 1;
        const f1v = o.over * this.jr(-0.5, 0.5);
        pts[pts.length - 1] = [
          y[0] + ((y[0] - z[0]) / d1) * o.over - ((y[1] - z[1]) / d1) * f1v,
          y[1] + ((y[1] - z[1]) / d1) * o.over + ((y[0] - z[0]) / d1) * f1v,
        ];
      }
      const rs = resample(pts, Math.max(2.2, w * 0.9));
      const n = rs.length;
      if (n < 3) {
        ctx.strokeStyle = this.inkA(alpha);
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        this.poly(pts, false);
        ctx.stroke();
        return;
      }
      const p1 = this.jr(0, 7),
        p2 = this.jr(0, 7),
        p3 = this.jr(0, 7),
        p4 = this.jr(0, 7);
      const f1 = this.jr(1.5, 3.5),
        f2 = this.jr(5, 9),
        f3 = this.jr(11, 17);
      const L = [],
        Rt = [],
        C = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const a = rs[Math.max(0, i - 1)],
          b = rs[Math.min(n - 1, i + 1)];
        let nx = -(b[1] - a[1]),
          ny = b[0] - a[0];
        const d = Math.hypot(nx, ny) || 1;
        nx /= d;
        ny /= d;
        const off =
          amp *
          (0.55 * Math.sin(t * f1 * 2 + p1) + 0.3 * Math.sin(t * f2 + p2) + 0.15 * Math.sin(t * f3 + p3));
        const px = rs[i][0] + nx * off + this.jr(-0.35, 0.35),
          py = rs[i][1] + ny * off + this.jr(-0.35, 0.35);
        let half =
          (w / 2) *
          (o.wedge ? 0.25 + 0.95 * t : 0.3 + 0.7 * smooth(Math.min(t, 1 - t) / taper)) *
          (1 + 0.38 * Math.sin(t * 7.3 + p4) + 0.14 * Math.sin(t * 19 + p2)) *
          this.jr(0.88, 1.14);
        half = Math.max(half, 0.28);
        L.push([px + nx * half, py + ny * half]);
        Rt.push([px - nx * half, py - ny * half]);
        C.push([px, py, nx, ny, half]);
      }
      // the graphite core
      ctx.beginPath();
      ctx.moveTo(L[0][0], L[0][1]);
      for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(Rt[i][0], Rt[i][1]);
      ctx.closePath();
      ctx.fillStyle = this.inkA(alpha * 0.62);
      ctx.fill();
      // dry granulation: graphite crumbs across and past the stroke,
      // and paper biting back into its edges — nothing stays smooth
      if (w >= 1.2) {
        for (const [px, py, nx, ny, half] of C) {
          const nd = Math.min(4, Math.max(1, Math.round(half * 1.5)));
          for (let k = 0; k < nd; k++) {
            if (this.chance(0.3)) continue;
            const u = this.jr(-1.05, 1.05);
            const sz = this.jr(0.7, 1.5) + (half > 2 ? 0.4 : 0);
            ctx.fillStyle = this.inkA(alpha * this.jr(0.2, 0.55));
            ctx.fillRect(
              px + nx * half * u + this.jr(-0.7, 0.7) - sz / 2,
              py + ny * half * u + this.jr(-0.7, 0.7) - sz / 2,
              sz,
              sz,
            );
          }
          if (this.chance(0.45)) {
            const u = (this.chance(0.5) ? 1 : -1) * this.jr(0.8, 1.15);
            const sz = this.jr(0.9, 2);
            ctx.fillStyle = this.paperA(this.jr(0.4, 0.8));
            ctx.fillRect(px + nx * half * u - sz / 2, py + ny * half * u - sz / 2, sz, sz);
          }
        }
      }
      if (o.ghost && this.chance(0.6)) {
        this.stroke(pts, w * 0.45, { alpha: alpha * 0.2, amp: amp * 1.9, taper });
        if (this.chance(0.3)) this.stroke(pts, w * 0.35, { alpha: alpha * 0.12, amp: amp * 2.6, taper });
      }
    }

    // a contour drawn in 2-3 passes that overlap, the sketcher's habit
    broken(pts, w, o = {}) {
      const n = pts.length;
      if (n < 10) {
        this.stroke(pts, w, o);
        return;
      }
      const segs = this.ri(2, 3);
      for (let i = 0; i < segs; i++) {
        const a = Math.max(0, Math.floor((n * i) / segs - n * 0.05));
        const b = Math.min(n, Math.floor((n * (i + 1)) / segs + n * 0.09));
        this.stroke(pts.slice(a, b), w * this.jr(0.6, 1.3), {
          ...o,
          alpha: (o.alpha ?? this.jr(0.68, 0.97)) * this.jr(0.75, 1.05),
          over: i === 0 || i === segs - 1 ? o.over : w * this.jr(0, 2),
        });
      }
    }

    // thin pencil line: tremor on the wobble, sometimes the pen lifts
    sline(pts, w, alpha, color) {
      if (!pts || pts.length < 2) return; // a one-point path is not a line
      const ctx = this.ctx;
      const rs = resample(pts, 3);
      const p1 = this.jr(0, 7),
        p2 = this.jr(0, 7),
        f = this.jr(4, 9);
      ctx.beginPath();
      let lift = false;
      for (let i = 0; i < rs.length; i++) {
        const t = i / (rs.length - 1 || 1);
        const a = rs[Math.max(0, i - 1)],
          b = rs[Math.min(rs.length - 1, i + 1)];
        let nx = -(b[1] - a[1]),
          ny = b[0] - a[0];
        const d = Math.hypot(nx, ny) || 1;
        const off = (w * 0.55 + 0.5) * (0.6 * Math.sin(t * f + p1) + 0.4 * Math.sin(t * f * 2.7 + p2));
        const x = rs[i][0] + (nx / d) * off + this.jr(-0.45, 0.45),
          y = rs[i][1] + (ny / d) * off + this.jr(-0.45, 0.45);
        if (!i || lift) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        lift = this.chance(0.035);
      }
      ctx.strokeStyle = color || this.inkA(Math.min(1, alpha * 1.3));
      ctx.lineWidth = w * this.jr(0.75, 1.3);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      // heavier pencil lines shed a few crumbs too
      if (!color && w >= 1.3) {
        for (let i = 0; i < rs.length; i += 2) {
          if (this.chance(0.55)) continue;
          const sz = this.jr(0.6, 1.2);
          ctx.fillStyle = this.chance(0.7)
            ? this.inkA(alpha * this.jr(0.2, 0.4))
            : this.paperA(this.jr(0.4, 0.7));
          ctx.fillRect(
            rs[i][0] + this.jr(-w * 0.8 - 0.6, w * 0.8 + 0.6) - sz / 2,
            rs[i][1] + this.jr(-w * 0.8 - 0.6, w * 0.8 + 0.6) - sz / 2,
            sz,
            sz,
          );
        }
      }
    }

    hatchFill(pts, spacing, ang, alpha, w = 1.1) {
      const ctx = this.ctx;
      const [x0, y0, x1, y1] = bbox(pts);
      const diag = Math.hypot(x1 - x0, y1 - y0);
      const cx = (x0 + x1) / 2,
        cy = (y0 + y1) / 2;
      ctx.save();
      this.poly(pts, true);
      ctx.clip();
      const px = Math.cos(ang + Math.PI / 2),
        py = Math.sin(ang + Math.PI / 2);
      const dx = Math.cos(ang),
        dy = Math.sin(ang);
      const n = Math.ceil(diag / spacing);
      for (let i = -n; i <= n; i++) {
        const t = i * spacing + this.jr(-0.2, 0.2) * spacing;
        this.sline(
          [
            [cx + px * t - dx * diag * 0.6, cy + py * t - dy * diag * 0.6],
            [cx + px * t + dx * diag * 0.6, cy + py * t + dy * diag * 0.6],
          ],
          w,
          alpha * this.jr(0.6, 1.1),
        );
      }
      ctx.restore();
    }

    scribbleFill(pts, spacing, alpha) {
      const ctx = this.ctx;
      const [x0, y0, x1, y1] = bbox(pts);
      ctx.save();
      this.poly(pts, true);
      ctx.clip();
      const slope = this.jr(-0.25, 0.25);
      for (let y = y0 - spacing; y < y1 + spacing; y += spacing * this.jr(0.8, 1.2)) {
        const line = [];
        const ph = this.jr(0, 7);
        for (let x = x0; x <= x1; x += 5)
          line.push([x, y + (x - x0) * slope + Math.sin(x * 0.55 + ph) * spacing * 0.42 + this.jr(-1, 1)]);
        if (line.length > 1) this.sline(line, 1, alpha * this.jr(0.6, 1.05));
      }
      ctx.restore();
    }

    // solid graphite: flat base, two scribble passes, eraser blobs lifting out
    pencilFill(pts, darkness) {
      const ctx = this.ctx;
      const [x0, y0, x1, y1] = bbox(pts);
      ctx.save();
      this.poly(pts, true);
      ctx.clip();
      ctx.fillStyle = this.inkA(darkness * 0.48);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let pass = 0; pass < 2; pass++) {
        const slope = this.jr(-0.5, 0.5),
          sp = this.jr(2.6, 3.8);
        for (let y = y0 - sp; y < y1 + sp; y += sp * this.jr(0.8, 1.25)) {
          const line = [];
          const ph = this.jr(0, 7);
          for (let x = x0; x <= x1; x += 5)
            line.push([x, y + (x - x0) * slope + Math.sin(x * 0.5 + ph) * sp * 0.4 + this.jr(-1, 1)]);
          if (line.length > 1) this.sline(line, this.jr(1.4, 2.2), darkness * this.jr(0.42, 0.62));
        }
      }
      for (let k = 0; k < this.ri(2, 3); k++) {
        this.poly(
          this.blobPts(
            this.jr(x0, x1),
            this.jr(y0, y1),
            (x1 - x0) * this.jr(0.1, 0.22),
            (y1 - y0) * this.jr(0.1, 0.2),
          ),
          true,
        );
        ctx.fillStyle = this.paperA(this.jr(0.06, 0.14));
        ctx.fill();
      }
      ctx.restore();
    }

    inkFill(pts, a) {
      this.poly(pts, true);
      this.ctx.fillStyle = this.inkA(a);
      this.ctx.fill();
    }
    paperFill(pts) {
      this.poly(pts, true);
      this.ctx.fillStyle = PAPER;
      this.ctx.fill();
    }

    colMix(c, f) {
      return c.map((v) => Math.max(0, Math.min(255, v * f)) | 0);
    }

    // shift a shape about its own centre: paint never lands quite on the drawing
    offsetShape(pts, scale, dx, dy, wob = 0) {
      let cx = 0,
        cy = 0;
      for (const p of pts) {
        cx += p[0];
        cy += p[1];
      }
      cx /= pts.length;
      cy /= pts.length;
      return pts.map((p) => [
        cx + (p[0] - cx) * scale + dx + (wob ? this.jr(-wob, wob) : 0),
        cy + (p[1] - cy) * scale + dy + (wob ? this.jr(-wob, wob) : 0),
      ]);
    }

    // watercolor: translucent layers that never register, a darker rim
    // where each pool dried, blooms pushing pigment outward, granulation
    washFill(pts, col, o = {}) {
      const { layers = 3, alpha = 0.17, bleed = 1, rim = true, blooms = true } = o;
      const c = this.ctx;
      for (let L = 0; L < layers; L++) {
        const shape = this.offsetShape(
          pts,
          1 + L * 0.018 * bleed,
          this.jr(-2.2, 2.2) * bleed,
          this.jr(-2.2, 2.2) * bleed,
          1.5 * bleed,
        );
        this.poly(shape, true);
        c.fillStyle = this.colA(this.colMix(col, 1 - L * 0.06), alpha);
        c.fill();
        // the tide line: pigment crowds the edge as the water retreats
        if (rim && L === layers - 1) {
          c.save();
          this.poly(shape, true);
          c.clip();
          c.strokeStyle = this.colA(this.colMix(col, 0.82), alpha * 1.5);
          c.lineWidth = this.jr(2.5, 5);
          c.lineJoin = 'round';
          this.poly(this.offsetShape(shape, 1, 0, 0, 1.2), true);
          c.stroke();
          c.restore();
        }
      }
      c.save();
      this.poly(this.offsetShape(pts, 1.03, 0, 0, 2), true);
      c.clip();
      if (blooms) {
        // backruns: water pushed in late carries pigment to a hard ring
        for (let k = 0; k < this.ri(1, 3); k++) {
          const [x0, y0, x1, y1] = bbox(pts);
          const b = this.blobPts(
            this.jr(x0, x1),
            this.jr(y0, y1),
            (x1 - x0) * this.jr(0.12, 0.3),
            (y1 - y0) * this.jr(0.12, 0.3),
          );
          this.poly(b, true);
          c.fillStyle = this.paperA(this.jr(0.12, 0.26));
          c.fill();
          c.strokeStyle = this.colA(this.colMix(col, 0.8), 0.16);
          c.lineWidth = this.jr(1.2, 2.4);
          c.stroke();
        }
      }
      // granulation: the heavy pigment settles into the paper's low spots
      const [gx0, gy0, gx1, gy1] = bbox(pts);
      const n = Math.min(320, ((gx1 - gx0) * (gy1 - gy0)) / 34);
      for (let i = 0; i < n; i++) {
        c.fillStyle = this.colA(this.colMix(col, 0.72), this.jr(0.05, 0.22));
        c.fillRect(this.jr(gx0, gx1), this.jr(gy0, gy1), this.jr(0.8, 1.9), this.jr(0.8, 1.9));
      }
      c.restore();
    }
  };
})();
