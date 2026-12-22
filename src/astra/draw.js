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
    build(model) {
      return Characters.build({ ...model, id: model.bodyId }, 232);
    },
    draw(slots, t, dt) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.scale(ratio, ratio);
      for (const { x, y, w, h, actor, lookX, lookY, lightX, lightY, near, phase } of slots) {
        const k = 0.78 * Math.min(w / actor.w, h / actor.h);
        const life = actor.a.life;
        const fear = Math.min(0.95, near * Math.max(0, life.profile.alarm - 0.79) * 1.44);
        if (dt > 0) Life.act(life, t, dt, phase, lookX, fear, near, null, lookX * 0.07);
        const blink = !dt
          ? 0
          : Math.max(0, 1 - Math.abs(((t + phase * 2) % (3 + phase * 0.26)) - 0.1) / 0.095);
        const stretch = !dt ? 0 : 0.021 * Math.sin(t * (1.68 + phase * 0.064) + phase);
        c.save();
        c.translate(x, y + h * 0.393);
        const width = w * 1.07;
        c.drawImage(floor, -width * 0.5, -width * 0.05, width, (width * 152) / 1200);
        c.scale(k, k);
        Characters.shadow(c, actor, lightX, lightY, near);
        Characters.paint(c, actor, {
          x: lookX,
          y: lookY,
          blink: Math.max(blink, life.blink),
          stretch,
          t,
          phase,
          near,
          fear,
        });
        c.restore();
      }
    },
    dispose: Characters.dispose,
  };
}
