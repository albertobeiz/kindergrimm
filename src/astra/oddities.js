'use strict';
// A handful of exceptional adornments. Each one crosses the outline of
// the head, so they are painted in the local coordinates of the portrait.
window.Oddities = (() => {
  const { dot, line, random, rough, TAU } = Pencil;
  const ink = '#211c20',
    bone = '#f0dcb0',
    brass = '#bd8043';
  const stroke = (c, path, color, width) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(path);
  };

  let wing;
  function moonWing() {
    if (wing) return wing;
    const c = Pencil.sheet(480, 615),
      r = random(3282);
    c.scale(5, 5);
    c.translate(5, 74);
    const outer = new Path2D(
      'M0 5 Q15 -40 65 -61 Q89 -72 82 -48 Q79 -32 70 -29 Q67 -18 59 -17 Q57 -10 46 -9 Q75 2 65 21 Q63 31 52 28 C43 23 39 48 32 39 Q28 26 0 5Z',
    );
    c.save();
    c.clip(outer);
    c.fillStyle = '#283538';
    c.fill(outer);
    const wash = c.createLinearGradient(10, 11, 78, -53);
    wash.addColorStop(0, '#2e423e');
    wash.addColorStop(0.63, '#75968a');
    wash.addColorStop(1, '#b55b38');
    c.fillStyle = wash;
    c.fill(
      new Path2D(
        'M5 4 Q19 -33 84 -61 Q69 -55 65 -36 Q56 -35 53 -23 Q41 -22 39 -14 Q34 -13 27 -6 Q52 -6 57 16 Q44 13 39 28Z',
      ),
    );
    for (let j = 0; j < 14; j++) {
      const path = new Path2D();
      path.moveTo(5, 5);
      const y = j * 8 - 68;
      path.quadraticCurveTo(32, y * 0.7, 86, y);
      stroke(c, path, ink, r() * 1.7 + 0.3);
      c.save();
      c.translate(0, 1.3);
      stroke(c, path, '#edd1949e', r() * 0.7 + 0.23);
      c.restore();
    }
    for (const [x, y, size] of [
      [48, -33, 1],
      [43, 11, 0.68],
    ]) {
      c.save();
      c.translate(x, y);
      c.rotate(-0.63);
      c.scale(size, size);
      for (const [radius, tone] of [
        [15, ink],
        [13, brass],
        [10, bone],
        [8, ink],
      ]) {
        c.fillStyle = tone;
        c.fill(rough(r, 0, 0, radius, radius * 0.81, 0.095));
      }
      dot(c, -2, 0, 3.8, 5.7, '#b9c9b0');
      dot(c, -1, 0, 2.1, 4, ink);
      dot(c, -3, -2, 0.96, 1, bone);
      c.restore();
    }
    for (let i = 0; i < 36; i++) {
      const x = 25 + r() * 56;
      dot(c, x, -x * 0.6 + 17 + r() * 4, r() * 1.7 + 0.3, 1.2, bone, -0.55);
    }
    for (let i = 0; i < 670; i++) {
      const x = r() * 90,
        y = r() * 112 - 70;
      Pencil.scratch(
        c,
        r,
        x,
        y,
        x - 5 - r() * 12,
        y + 7,
        0.14 + r() * 0.73,
        r() < 0.5 ? '#e5c7856b' : '#120c1c79',
      );
    }
    c.restore();
    stroke(c, outer, ink, 1.78);
    c.translate(-0.83, 1.13);
    stroke(c, outer, '#3b2420cc', 0.53);
    Pencil.rub(c, -5, -74, 96, 123, 0.76);
    return (wing = c.canvas);
  }
  function moth(c, a, u) {
    for (const d of [-1, 1]) {
      c.save();
      c.translate(d * 22, -4);
      const open = 0.84 + 0.14 * Math.sin(u * 11) + 0.032 * Math.sin(28 * u);
      c.scale(d * open, 0.91);
      c.rotate(0.105 * Math.sin(u * 11 + 0.5) + a.life.swing * d * 0.38);
      c.drawImage(moonWing(), -5, -74, 96, 123);
      c.restore();
    }
  }

  function oracle(c, a, u, x, y, blink) {
    for (let i = -1; i <= 1; i++) {
      const r = i ? 9 : 12;
      const tx = i * 32 + 3.5 * Math.sin(4 * u + i * 2) + a.life.drag * 22 + x * 4;
      const ty = (i ? -68 : -86) + 2.6 * Math.cos(6 * u + i) + y * 4;
      const nerve = new Path2D();
      nerve.moveTo(i * 17, -28);
      nerve.bezierCurveTo(i * 13, -59, tx - i * 11, ty + 28, tx, ty);
      stroke(c, nerve, ink, 4.4);
      stroke(c, nerve, brass, 1.5);
      c.save();
      c.translate(tx, ty);
      c.rotate(i * 0.27 + a.life.swing * 0.48);
      for (let lash = -2; lash <= 2; lash++)
        line(c, [lash * r * 0.36, -r * 0.63, lash * r * 0.53, -r * 1.23 + Math.abs(lash) * 0.7], 1.3, ink);
      const marks = random(853 + i);
      c.fillStyle = ink;
      c.fill(rough(marks, 0, 0, r + 1.5, r + 1.7, 0.092));
      stroke(c, rough(marks, -0.4, 0.62, r + 1.9, r + 2, 0.064), '#30211bcc', 0.48);
      dot(c, 0, 0, r, r - 0.2, brass);
      for (let j = -4; j <= 4; j++) {
        const h = Math.sqrt(1 - (j / 5) ** 2) * r;
        line(c, [r * j * 0.2 - 1, h + 1.4, r * j * 0.2, h - 2], 0.54, ink);
      }
      const open = 1 - 0.9 * Math.max(blink, Math.max(0, Math.sin(3 * u + i)) ** 56);
      c.scale(r * 0.96, r * 0.91 * open);
      c.fillStyle = bone;
      c.fill(rough(marks, 0, 0, 1, 1, 0.053));
      c.fillStyle = ink;
      c.fill(rough(marks, 0.39 * x, 0.39 * y, 0.61, 0.63, 0.079));
      dot(c, 0.39 * x - 0.2, 0.39 * y - 0.24, 0.137, 0.16, '#fff7e2');
      c.restore();
    }
  }

  function orbit(c, a, u, front) {
    c.save();
    c.rotate(-0.22 + 0.054 * Math.sin(u * 3) + a.life.swing * 0.31);
    const start = front ? 0 : Math.PI;
    for (const [w, h, color, width] of [
      [78, 34, ink, 3.78],
      [78, 34, brass, 2.2],
      [82, 37, ink, 0.68],
      [74, 32, '#946640', 0.9],
    ]) {
      c.beginPath();
      c.ellipse(0, 1, w, h, 0, start, start + Math.PI);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    const marks = random(643);
    for (let i = 0; i < 45; i++) {
      const angle = start + marks() * Math.PI;
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      const x = dx * (76 + marks() * 7),
        y = 1 + dy * (33 + marks() * 5);
      line(c, [x, y, x - 6 * dy + marks(), y + 2 * dx], marks() * 0.66 + 0.18, '#211616ae');
    }
    for (let i = 0; i < 3; i++) {
      const angle = u * (3 + i) + i * 2.7;
      if (Math.sin(angle) >= 0 !== front) continue;
      const w = 78 + i * 2,
        r = [8, 3, 2][i];
      c.save();
      c.translate(w * Math.cos(angle), 1 + (34 + i) * Math.sin(angle));
      dot(c, 0, 0, r + 1, r + 0.91, ink);
      dot(c, 0, 0, r, r, i ? brass : '#ad5742');
      if (!i) {
        dot(c, 1, -1, 6.6, 6.9, '#dab068');
        dot(c, 3, -2, 1.8, 2, '#ac663c');
        dot(c, -1, 3, 1.3, 1.4, '#af7344');
        for (let j = 0; j < 6; j++) line(c, [j - 7, -0.1 * j, j - 5, 4 + j * 0.44], 0.58, '#372319ae');
      }
      c.restore();
    }
    c.restore();
  }

  function paint(c, a, t, phase, x, y, blink, front) {
    const u = (t * TAU) / 16 + phase;
    if (a.rarity === 'satellite') orbit(c, a, u, front);
    else if (!front && a.rarity === 'oracle') oracle(c, a, u, x, y, blink);
    else if (!front && a.rarity === 'moth') moth(c, a, u);
  }
  return { paint };
})();
