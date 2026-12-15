const floor = Pencil.ground();

export function create(canvas) {
  const c = canvas.getContext('2d');
  let ratio;
  return {
    size(w, h, dpr) {
      ratio = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    },
    build(model, small) {
      return Characters.build({ ...model, id: model.bodyId }, small ? 232 : 780);
    },
    draw(slots, t, dt) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.scale(ratio, ratio);
      for (const slot of slots) {
        const { x, y, w, h, actor, lookX, lookY, scale, phase, thumb } = slot;
        const k = scale * Math.min(w / actor.w, h / actor.h);
        const life = actor.a.life;
        const near = thumb ? 0 : (slot.near ?? 0);
        const fear = Math.min(0.95, near * Math.max(0, life.profile.alarm - 0.79) * 1.44);
        if (!thumb && dt > 0) Life.act(life, t, dt, phase, lookX, fear, near, null, lookX * 0.07);
        const blink =
          thumb || !dt ? 0 : Math.max(0, 1 - Math.abs(((t + phase * 2) % (3 + phase * 0.26)) - 0.1) / 0.095);
        const stretch = thumb || !dt ? 0 : 0.021 * Math.sin(t * (1.68 + phase * 0.064) + phase);
        const sheet = slot.grid || thumb;
        const baseline = y + (sheet ? h * 0.393 : actor.h * k * 0.5);
        c.save();
        c.translate(x, baseline);
        if (!thumb) {
          const width = sheet ? w * 1.07 : Math.min(actor.w * k * 1.52, w * 0.91);
          c.drawImage(floor, -width * 0.5, -width * 0.05, width, (width * 152) / 1200);
        }
        c.scale(k, k);
        if (!thumb) Characters.shadow(c, actor, slot.lightX ?? -0.61, slot.lightY ?? -0.46, near);
        Characters.paint(c, actor, {
          x: lookX,
          y: lookY,
          blink: Math.max(blink, life.blink),
          stretch,
          t,
          phase,
          near,
          fear,
          small: thumb,
        });
        c.restore();
      }
    },
    dispose: Characters.dispose,
  };
}
