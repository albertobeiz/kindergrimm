'use strict';
window.Flock = (() => {
  const { random, background, butterfly, dot, line, TAU } = Pencil;
  const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
  const mix = (a, b, u) => a + (b - a) * u;
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
  const COUNT = 200,
    PERIOD = 16,
    BEAT = TAU / PERIOD;

  // Stage directions in fractions of the frame. The same movement drives the
  // unattended scene and offline capture. Ease into rests, fly through arcs.
  const path = [
    [0, 0.5, 0.46],
    [0.75, 0.52, 0.45],
    [1.68, 0.78, 0.28],
    [2.25, 0.78, 0.31],
    [3.66, 0.25, 0.61],
    [4.4, 0.22, 0.59],
    [5.3, 0.32, 0.28],
    [6.35, 0.61, 0.56],
    [7.03, 0.68, 0.59],
    [8.35, 0.48, 0.42],
    [9.6, 0.5, 0.42],
    [10.65, 0.53, 0.45],
    [11.4, 0.52, 0.45],
    [12.52, 0.23, 0.27],
    [13.74, 0.64, 0.65],
    [14.72, 0.59, 0.49],
    [15.65, 0.5, 0.46],
    [16, 0.5, 0.46],
  ];
  function flight(t) {
    const s = ((t % PERIOD) + PERIOD) % PERIOD;
    let j = 0;
    while (path[j + 1][0] < s) j++;
    const [ta, xa, ya] = path[j],
      [tb, xb, yb] = path[j + 1];
    const u = smooth((s - ta) / (tb - ta)),
      arc = Math.sin(u * Math.PI);
    const wave = (TAU * s) / PERIOD;
    return {
      x: mix(xa, xb, u) + 0.011 * Math.sin(wave * 11) + arc * (yb - ya) * 0.32,
      y: mix(ya, yb, u) + 0.016 * Math.sin(wave * 16) + arc * (xa - xb) * 0.26,
      hold: s >= 8.56 && s < 10.64,
    };
  }

  // Allocate exactly COUNT seats in perspective. A different aspect ratio
  // creates a new seating plan, keeping the foreground large on a phone.
  function layout(w, h, seed, dpr) {
    const r = random(seed);
    const rows = clamp(Math.round(Math.sqrt((COUNT * h) / w / 0.9)), 6, 31);
    const weights = Array.from({ length: rows }, (_, j) => Math.exp((-1.06 * j) / rows));
    const total = weights.reduce((sum, v) => sum + v, 0);
    const cast = [];

    let budget = 0;
    const plane = (t) => Math.expm1(t * 1.06) / Math.expm1(1.06);
    for (let j = 0; j < rows; j++) {
      budget += (weights[j] * COUNT) / total;
      const n = Math.round(budget) - cast.length;
      const depth = j / (rows - 1);
      const dy = h * (plane((j + 1) / rows) - plane(j / rows));
      const floor = h * plane((j + 0.93) / rows);
      const offset = (j % 2 ? 0.24 : -0.24) + 0.1 * (r() - 0.5);
      const sizes = Array.from({ length: n }, () => 0.73 + r() * 0.54);
      const unit = w / (sizes.reduce((s, v) => s + v, 0) - 0.5);
      let left = (-0.25 + offset) * unit;
      for (let i = 0; i < n; i++) {
        const span = sizes[i] * unit;
        const x = left + span * 0.5;
        left += span;
        const actorSeed = (r() * 4294967296) | 0;
        const ground = floor + dy * ((r() - 0.5) * 0.19 + 0.062 * Math.sin((9 * x) / w + j));
        const width = span * (0.81 + r() * 0.11);
        const height = dy * 0.77;
        const id = cast.length;

        cast.push({
          id,
          actorSeed,
          depth,
          ground,
          x,
          y: ground - 0.62 * height,
          w: width,
          h: height,
          lean: 0,
          velocity: 0,
          phase: r() * TAU,
          lookX: 0,
          lookY: 0,
          fear: 0,
          near: 0,
          sleep: 0,
          flinch: 0,
          shut: 0,
          delay: 0.035 + r() * 0.17,
          blink: PERIOD / Math.floor(3 + r() * 5),
          nap: r() < 0.25,
          yaw: 0,

          neighbors: [],
        });
      }
    }
    // Avoid casting identical eyes at adjacent positions.
    for (const b of cast)
      for (const other of cast) {
        if (other.id === b.id) continue;
        const dx = (b.x - other.x) / ((b.w + other.w) * 0.5);
        const dy = (b.y - other.y) / ((b.h + other.h) * 0.5);
        if (dx * dx + dy * dy < 3.6) b.neighbors.push(other);
      }
    Faces.casting(cast, seed);
    // Keep a cooler, quieter palette behind the bright red butterfly.
    const pigments = [
      'soot',
      'indigo',
      'petrol',
      'sage',
      'blue',
      'chalk',
      'wine',
      'clay',
      'ochre',
      'charcoal',
      'aubergine',
      'ivory',
    ];
    for (const b of cast) {
      // A few shorter balls and taller bipeds interrupt the mass of fluff.
      const id = ['ball', 'fluff', 'fluff', 'biped', 'fluff', 'fluff'][Math.abs(b.actorSeed) % 6];
      const model = Characters.recipe(id, b.actorSeed);
      const color = pigments[model.rolls.color % pigments.length];
      model.rolls.color = Characters.withIndex(
        'color',
        model.rolls.color,
        Characters.choices.color.indexOf(color),
      );
      model.rolls.eyes = Characters.withIndex('eyes', model.rolls.eyes, Faces.roles.indexOf(b.role));
      b.actor = Characters.build(model, b.w * dpr * 1.42, b.depth, true);
      b.a = b.actor.a;
      const fit = (b.h * 1.5) / b.actor.h;
      b.scale = clamp(b.w / 100, fit * 0.82, fit * 1.14) * 1.062;
      b.y = b.ground - b.actor.rise * b.scale;
      b.walk = gait(b);
      b.delay /= b.a.pace * b.a.life.profile.attention;
      b.push = 0;
      b.hide = 0;
      b.delay = clamp(b.delay, 0.028, 0.32);
    }
    // Cast neighbouring pairs along each row. A timid actor also chooses
    // someone in front of it with enough room to peek over a shoulder.
    for (const b of cast) {
      const next = cast[b.id + 1];
      if (!b.partner && next && Math.abs(next.ground - b.ground) < 0.5 * b.h) {
        b.partner = next;
        next.partner = b;
      }
      if (b.a.life.nature === 'shy') {
        b.cover = b.neighbors
          .filter((n) => n.ground > b.ground + 0.35 * b.h && n.a.life.nature !== 'shy')
          .sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0];
      }
    }
    return cast;
  }

  // A landing is a point in the drawing, before camera zoom. Both feet
  // use the same path with their own natural stance width added when drawn.
  function gait(b) {
    const foot = () => ({ x: b.x, y: b.y });
    return {
      homeX: b.x,
      homeY: b.y,
      from: foot(),
      planted: foot(),
      to: foot(),
      // A whole number of left/right pairs per film keeps the feet in phase.
      beats: 2 * Math.round((54 + 14 * b.a.shy + (b.actor.biped ? -4 : 2)) * b.a.life.profile.tempo),
      slot: null,
      side: 1,
      offsetX: 0,
      offsetY: 0,
      lift: 0,
      sway: 0,
      drive: 0,
      reach: 0,
      reachTarget: 0,
    };
  }

  // Commit one destination on toe-off. A fast turn can change the next
  // step but can never drag the supporting foot along with the insect.
  function chooseLanding(scene, b, calm) {
    const { walk, actor, scale } = b;
    const { to, planted, homeX, homeY } = walk;
    const size = 100 * scale;
    const dark = smooth((scene.night - 0.045 - b.delay * 0.6) / 0.65);
    const open = 1 - dark;
    const radius = scene.radius;
    // Step to the side of the approaching flight path. Look only a fraction
    // of a second ahead, so a change of direction still catches some by surprise.
    const vx = scene.aheadX,
      vy = scene.aheadY;
    const dx = planted.x - scene.x,
      dy = planted.y - scene.y;
    const ahead = clamp((dx * vx + dy * vy) / (vx * vx + vy * vy + 1)) * open;
    const sx = dx - ahead * vx,
      sy = dy - ahead * vy;
    const distance = Math.hypot(sx, sy);
    const ux = distance > 0.01 ? sx / distance : Math.cos(b.phase);
    const uy = distance > 0.01 ? sy / distance : Math.sin(b.phase);
    const homeDistance = Math.hypot(homeX - scene.x, homeY - scene.y);
    const clearance = radius * (0.89 + b.a.life.profile.space + 0.14 * b.a.shy - 0.15 * calm) + 0.47 * size;
    const outskirts = 1 - smooth((distance - clearance * 0.82) / (clearance * 1.35));
    const retreat = (Math.max(0, clearance - distance) * 2.65 + radius * 0.42 * outskirts) * open;

    // Night draws them up to the edge of the light. The front row leaves
    // room for the wings and the others press in from further afield.
    const ring = radius * 0.55 + size * 0.36;
    const gather = dark * Math.min(size * 1.65, Math.max(0, homeDistance - ring) * 0.36);
    const stop = dark * Math.max(0, ring - distance) * 2.1;
    const pull = gather / Math.max(1, homeDistance);
    let goalX = homeX + (scene.x - homeX) * pull + ux * (retreat + stop);
    let goalY = homeY + (scene.y - homeY) * pull + uy * (retreat + stop);

    if (b.cover && b.hide > 0.01) {
      const friend = b.cover;
      const side = Math.sign(homeX - friend.walk.homeX) || 1;
      const shoulder = side * (scale + friend.scale) * 24;
      const behind = friend.ground - actor.rise * scale - size * 0.42;
      goalX = mix(goalX, friend.x + shoulder, b.hide);
      goalY = mix(goalY, Math.min(friend.y - 0.38 * size, behind), b.hide);
    }
    // A bump changes the NEXT foothold. Never move a planted foot.
    goalX += b.push * size * 0.5;
    const reach = size * (actor.biped ? 0.324 : 0.288) * b.a.life.profile.stride;
    const dxGoal = goalX - planted.x,
      dyGoal = goalY - planted.y;
    const gap = Math.hypot(dxGoal, dyGoal);
    const rate = 0.3 + 0.17 * smooth(gap / size);
    const amount = Math.min(rate, reach / Math.max(0.001, Math.hypot(dxGoal, 1.12 * dyGoal)));
    goalX = planted.x + dxGoal * amount;
    goalY = planted.y + dyGoal * amount;
    // Test the intended landing rather than the old position. A walker
    // may meet someone who started several rows away.
    for (const n of scene.cast) {
      if (n === b) continue;
      const shelter = b.cover === n ? b.hide : n.cover === b ? n.hide : 0;
      const rx = (scale + n.scale) * (43 - 9 * shelter);
      const x = goalX - n.walk.to.x;
      if (Math.abs(x) >= rx) continue;
      const y = goalY - n.walk.to.y;
      const ry = (scale * b.a.height + n.scale * n.a.height) * 37;
      const q = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (q >= 1) continue;
      if (q < 0.81 && Math.abs(x) > rx * 0.23 && (goalX - planted.x) * x < 0 && !shelter) {
        const force = smooth((0.81 - q) / 0.42) * (b.a.life.nature === 'grumpy' ? 1 : 0.65);
        if (force > Math.abs(n.push)) {
          n.push = -Math.sign(x) * force;
          walk.reachTarget = n.push;
        }
      }
      const shove = (0.43 + 0.47 * smooth((0.79 - q) / 0.45)) * (1 / Math.sqrt(Math.max(0.001, q)) - 1);
      goalX += x * shove;
      goalY += y * shove;
    }

    // Centre of mass moves half a stride each beat. Limit reach in both
    // axes so short legs never have to stretch to catch up with the pointer.
    const mx = goalX - planted.x,
      my = goalY - planted.y;
    const remaining = Math.hypot(mx, 1.12 * my);
    const fraction = remaining < size * 0.001 ? 0 : Math.min(1, reach / remaining);
    to.x = clamp(
      planted.x + mx * fraction,
      Math.min(homeX, 0.12 * size),
      Math.max(homeX, scene.w - 0.12 * size),
    );
    to.y = clamp(
      planted.y + my * fraction,
      Math.min(homeY, 0.08 * size),
      Math.max(homeY, scene.h - actor.rise * scale),
    );
  }

  function step(scene, b, time, calm) {
    const w = b.walk;
    const clock = (time * w.beats) / PERIOD + b.phase / TAU;
    const slot = Math.floor(clock),
      u = clock - slot;
    if (slot !== w.slot) {
      const last = w.from;
      w.from = w.planted;
      w.planted = w.to;
      w.to = last;
      w.slot = slot;
      w.side = slot % 2 === 0 ? 1 : -1;
      chooseLanding(scene, b, calm);
    }
    const { from, planted, to, side } = w;
    const phase = smooth(u);
    const swingX = mix(from.x, to.x, phase),
      swingY = mix(from.y, to.y, phase);
    b.x = (planted.x + swingX) * 0.5;
    b.y = (planted.y + swingY) * 0.5;
    b.ground = b.y + b.actor.rise * b.scale;
    w.offsetX = (b.x - planted.x) / b.scale;
    w.offsetY = (b.y - planted.y) / b.scale;
    const arc = Math.sin(Math.PI * u);
    const stride = Math.hypot(to.x - from.x, to.y - from.y) / b.scale;
    w.lift = arc * clamp(stride / 27) * b.a.life.profile.lift;
    w.sway = side * w.lift;
    w.drive = arc * clamp((to.x - from.x) / (36 * b.scale), -1, 1);
  }

  class Crowd {
    constructor(canvas, seed = 7) {
      this.canvas = canvas;
      this.c = canvas.getContext('2d', { alpha: false });
      this.seed = seed;
      this.time = 0;
      this.night = 0;
      this.held = 0;
      this.zoom = 1;
      this.closeup = false;
      this.pos = { x: 0.5, y: 0.46, vx: 0, vy: 0 };
      this.waves = [];
      this.dust = [];
      this.trail = [];
      this.r = random(seed);
      this.angle = 0;
      this.energy = 0;
      this.pointer = { auto: true, hold: false, x: 0.5, y: 0.46, still: 0 };
    }
    size(w, h, dpr = 1) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.paper = background(this.canvas.width, this.canvas.height);
      if (this.cast) for (const b of this.cast) Characters.dispose(b.actor);
      this.cast = layout(w, h, this.seed, dpr);
      this.drawOrder = this.cast.slice();
      this.short = Math.min(w, h);
      this.unit = Math.sqrt((w * h) / COUNT);
      this.radius = Math.min(this.short * 0.225, Math.max(this.short * 0.136, this.unit * 1.35));
      this.dust.length = this.waves.length = this.trail.length = 0;
      this.x = this.pos.x * w;
      this.y = this.pos.y * h;
      // Settle the opening composition before the first painted frame.
      for (let i = 71; i >= 0; i--) this.solve(1 / 60, this.time - i / 60);
    }
    move(x, y) {
      const p = this.pointer;
      if (p.auto) {
        this.held = 0;
        p.hold = false;
      }
      if (p.auto || Math.hypot((x - p.x) * this.w, (y - p.y) * this.h) > 1) p.still = 0;
      p.x = clamp(x);
      p.y = clamp(y);
      p.auto = false;
    }
    press() {
      this.pointer.hold = true;
      this.pointer.still = 0;
    }
    release() {
      if (!this.pointer.hold) return;
      this.pointer.hold = false;
      this.pulse(this.pointer.x * this.w, this.pointer.y * this.h, 1 + clamp(this.held) * 0.47);
      this.held = 0;
    }
    direct() {
      this.pointer.auto = true;
      this.pointer.hold = false;
      this.held = 0;
      this.time = 0;
      this.waves.length = this.trail.length = 0;
    }
    pulse(x = this.x, y = this.y, power = 1) {
      const r = this.r;
      this.waves.push({ x, y, power, t: 0 });
      if (this.waves.length > 5) this.waves.shift();
      for (let i = 0; i < 53; i++) {
        const angle = TAU * r(),
          speed = (0.2 + r() * 0.78) * this.short * power;
        this.dust.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          length: 0.22 + r() * 0.63,
          age: 0,
          angle,
          spin: 14 * r() - 7,
          sz: (0.012 + 0.033 * r()) * this.unit,
          red: i % 3 === 0,
        });
      }
      if (this.dust.length > 220) this.dust.splice(0, this.dust.length - 220);
    }
    tick(dt) {
      const p = this.pointer,
        pos = this.pos;
      const prev = this.time;
      this.time += dt;
      p.still = p.hold ? 0 : p.still + dt;
      if (p.auto) {
        const f = flight(this.time);
        p.x = f.x;
        p.y = f.y;
        const crossed = (s) =>
          Math.floor((prev - s + 1e-8) / PERIOD) < Math.floor((this.time - s + 1e-8) / PERIOD);
        if (crossed(3.92) || crossed(13.71)) this.pulse();
        if (p.hold && !f.hold) this.pulse(this.x, this.y, 1.48);
        p.hold = f.hold;
      }
      this.zoom += ((this.closeup ? 1.94 : 1) - this.zoom) * ease(6, dt);
      this.held = p.hold ? this.held + dt : 0;
      this.night += (smooth((this.held - 0.22) / 0.87) - this.night) * ease(p.hold ? 8 : 5.8, dt);
      const speed = p.auto ? 24 : 34;
      // Damped second-order follow. The cursor is always the target, but
      // the little body takes a few frames to bank around a corner.
      for (const axis of ['x', 'y']) {
        const v = 'v' + axis;
        pos[v] += ((p[axis] - pos[axis]) * speed * speed - 1.6 * speed * pos[v]) * dt;
        pos[axis] += pos[v] * dt;
      }
      this.x = pos.x * this.w;
      this.y = pos.y * this.h;
      this.angle += (clamp(pos.vx * 1.5, -1.08, 1.08) - this.angle) * ease(10, dt);
      this.energy += (clamp(Math.hypot(pos.vx, pos.vy) * 1.6) - this.energy) * ease(9, dt);
      if (
        !this.trail.length ||
        Math.hypot(this.x - this.trail.at(-1).x, this.y - this.trail.at(-1).y) > this.unit * 0.1
      ) {
        this.trail.push({ x: this.x, y: this.y, t: this.time });
      }
      while (this.trail.length && this.time - this.trail[0].t > 0.48) this.trail.shift();
      for (const wave of this.waves) wave.t += dt;
      while (this.waves.length && this.waves[0].t > 1.85) this.waves.shift();
      for (const f of this.dust) {
        f.age += dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= Math.exp(-3.2 * dt);
        f.vy = f.vy * Math.exp(-3.2 * dt) + dt * this.short * 0.56;
        f.angle += f.spin * dt;
      }
      if (this.dust.length) this.dust = this.dust.filter((f) => f.age < f.length);
      this.solve(dt);
    }

    solve(dt, stepTime = this.time) {
      const t = this.time,
        p = this.pointer;
      const calm = p.auto || p.hold ? 0 : smooth((p.still - 1) / 2.3);
      const radius = this.radius * (1 + 0.2 * this.energy - 0.31 * calm - 0.34 * this.night);
      const waveSpeed = Math.max(this.w, this.h) * 1.12;
      const next = p.auto ? flight(stepTime + 0.46) : p;
      const dx = next.x * this.w - this.x,
        dy = next.y * this.h - this.y;
      const reach = Math.min(1, (this.radius * 2.35) / Math.max(1, Math.hypot(dx, dy)));
      this.aheadX = dx * reach;
      this.aheadY = dy * reach;
      for (const b of this.cast) {
        step(this, b, stepTime, calm);
        const { x: ax, y: ay, phase, a } = b;
        const dx = b.x - this.x,
          dy = b.y - this.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const ux = dx / d,
          uy = dy / d;
        const anchor = Math.hypot(b.walk.homeX - this.x, b.walk.homeY - this.y);
        b.near = 1 - smooth((anchor - radius * 0.4) / (radius * 1.6));
        // In the dark a blink runs outwards. For one beat every eye
        // looks through the screen before turning back to the insect.
        const cue = this.held - 0.74 - (0.48 * anchor) / waveSpeed - b.delay * 0.6;
        const stare = smooth((cue - 0.07) / 0.15) * (1 - smooth((cue - 0.96) / 0.34));
        let recoil = 0,
          fear = 0,
          flinch = 0,
          shut = smooth(cue / 0.085) * (1 - smooth((cue - 0.17) / 0.13));
        // The wave is a blink, a quick crouch and a slower recovery.
        for (const wave of this.waves) {
          const wx = ax - wave.x,
            wy = ay - wave.y,
            len = Math.hypot(wx, wy) || 0.01;
          const age = wave.t - len / waveSpeed - b.delay * 0.25;
          if (age < 0 || age > 0.91) continue;
          const amp = wave.power * (1 - 0.39 * clamp(len / waveSpeed));
          const beat = Math.sin(clamp(age / 0.36) * Math.PI);
          const bump = Math.sin(clamp((age - 0.05) / 0.44) * Math.PI);
          recoil += amp * (wx / len) * beat * beat;
          flinch = Math.max(flinch, amp * (bump - 0.25 * Math.sin(clamp(age / 0.12) * Math.PI)));
          fear = Math.max(fear, amp * (1 - smooth((age - 0.16) / 0.59)));
          shut = Math.max(shut, smooth(age / 0.055) * (1 - smooth((age - 0.075) / 0.094)));
        }
        const life = a.life;
        const { profile, nature } = life;
        if (b.cover) {
          const seek = (1 - this.night) * smooth(Math.max(fear, b.near) * 1.48) * 0.93;
          b.hide += (seek - b.hide) * ease(seek > b.hide ? 7 : 2.95, dt);
        }
        b.push *= Math.exp(-dt * 6.8);
        b.walk.reach += (b.walk.reachTarget - b.walk.reach) * ease(21, dt);
        b.walk.reachTarget *= Math.exp(-dt * 5.3);
        const target = clamp(
          ux * b.near * (0.146 - 0.18 * calm - 0.24 * this.night) +
            recoil * 0.17 * profile.alarm +
            b.push * 0.27,
          -0.32,
          0.32,
        );
        const k = 10 + 4 * a.shy;
        b.velocity += ((target - b.lean) * k * k - 1.65 * k * b.velocity) * dt;
        b.lean += b.velocity * dt;
        const reaction = ease(1.95 / b.delay, dt);
        let lookX = -ux * (1 - stare);
        let lookY = -uy * (1 - stare);
        // Attention returns to the insect on pointer input and at night.
        const free = p.auto ? 1 : calm;
        const other = b.partner;
        if (other) {
          const lead = b.id < other.id ? b : other;
          const weight = free * (1 - this.night) * (1 - b.near) * (1 - clamp(fear));
          Life.exchange(life, t + lead.phase, b !== lead, weight);
          const peer = b.hide > 0.4 ? b.cover : other;
          const ox = peer.x - b.x,
            oy = peer.y - b.y;
          const len = Math.max(0.01, Math.hypot(ox, oy));
          const glance = Math.max(life.glance, free * b.hide * 0.87);
          lookX = mix(lookX, ox / len, glance);
          lookY = mix(lookY, oy / len, glance);
        }
        if (nature === 'dreamy') {
          const drift = smooth((Math.sin(t * BEAT * 5 + phase * 9) - 0.55) * 3) * free * (1 - this.night);
          lookX = mix(lookX, Math.sin(phase * 12), drift);
          lookY = mix(lookY, -0.58, drift);
        }
        b.lookX += (lookX - b.lookX) * reaction;
        b.lookY += (lookY - b.lookY) * reaction;
        b.yaw = a.tilt * 0.48 + b.lookX * 0.067 + b.lean * 0.64;
        b.fear = clamp(profile.alarm * Math.max(fear, 0.82 * this.energy * b.near, 0.46 * Math.abs(b.push)));
        b.flinch = Math.min(1, flinch * profile.alarm + 0.31 * b.hide + 0.23 * Math.abs(b.push));
        Life.act(life, t, dt, phase, b.lookX, b.fear, b.near, b.walk, b.lean);
        const sleep = b.nap
          ? calm *
            (1 - smooth(this.energy * 5)) *
            smooth((p.still - 2.9 - a.shy * 3) / 0.65) *
            (1 - this.night)
          : 0;
        b.sleep += (sleep - b.sleep) * ease(sleep ? 3 : 12, dt);
        const blink = (t + phase * 2.62) % b.blink;
        b.shut = Math.max(shut, life.blink, b.sleep, smooth(1 - Math.abs(blink - 0.088) / 0.088));
      }
    }
    paint() {
      const { c, time: t, night, x, y, unit, zoom } = this;
      // The world scales around the butterfly, keeping it under the cursor.
      const dpr = this.dpr * zoom;
      const tx = this.dpr * (1 - zoom) * x,
        ty = this.dpr * (1 - zoom) * y;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(this.paper, 0, 0);
      c.setTransform(dpr, 0, 0, dpr, tx, ty);
      if (night > 0.001) {
        c.fillStyle = 'rgba(16,16,24,' + night + ')';
        c.fillRect(0, 0, this.w, this.h);
      }
      // Put all the cast shadows on the paper before painting a single body.
      for (const b of this.cast) {
        const k = dpr * b.scale;
        c.setTransform(k, 0, 0, k, dpr * b.x + tx, dpr * b.ground + ty);
        const dx = x - b.x,
          dy = y - b.y;
        const radius = Math.max(this.radius * 0.6, Math.hypot(dx, dy));
        Characters.shadow(c, b.actor, dx / radius, dy / radius, b.near, night, b.walk.lift);
      }
      // A stride can take someone past another row. Only the ground
      // plane determines depth, never the lifted shoe or the bobbing head.
      this.drawOrder.sort((a, b) => a.ground - b.ground || a.id - b.id);
      for (const b of this.drawOrder) {
        const { a, phase, shut, fear, flinch, sleep, near } = b;
        // Each actor takes four, five or six breaths in the looping shot.
        const breath = Math.sin(t * BEAT * (4 + (b.id % 3)) + phase);
        const stretch = 0.037 * breath - 0.18 * flinch - 0.14 * sleep - 0.046 * near;
        const k = dpr * b.scale;
        c.setTransform(k, 0, 0, k, dpr * b.x + tx, dpr * b.ground + ty);
        const glow = night > 0 ? 1 - smooth((Math.hypot(b.x - x, b.y - y) / this.radius - 0.5) / 2.35) : 0;
        Characters.paint(c, b.actor, {
          walk: b.walk,
          x: b.lookX,
          y: b.lookY,
          blink: shut,
          stretch,
          t,
          phase,
          turn: b.yaw,
          lean: b.lean * 100,
          fear,
          night,
          near,
          opacity: 1 - (0.983 - glow * 0.49) * smooth((night - 0.41) / 0.59),
          small: true,
        });
        if (sleep > 0.45 && a.shy > 0.36) {
          const u = (t * 0.63 + phase) % 1;
          c.globalAlpha = sleep * Math.sin(u * Math.PI);
          c.translate(21 + 7 * u + Math.sin(u * 6) * 2, -b.actor.rise * (1 + stretch) - 18 - 24 * u);
          c.scale(0.75 + u * 0.48, 0.75 + u * 0.48);
          const z = [-4, -4, 4, -5, -3, 4, 5, 3];
          line(c, z, 3.8, '#281e16');
          line(c, z, 1.9, '#fffae6');
          c.globalAlpha = 1;
        }
      }
      c.setTransform(dpr, 0, 0, dpr, tx, ty);
      // A broken trail, like the comma strokes in the wings.
      for (let j = 0; j < this.trail.length; j++) {
        const point = this.trail[j],
          age = t - point.t;
        if (age > 0.046) {
          c.globalAlpha = 0.86 * clamp(1 - age / 0.48);
          const d = (1 - age / 0.48) * unit * 0.039;
          dot(
            c,
            point.x,
            point.y + Math.sin(point.t * BEAT * 81) * age * unit * 0.37,
            d,
            d * 0.83,
            '#e43712',
          );
        }
      }
      for (const f of this.dust) {
        c.globalAlpha = 1 - (f.age / f.length) ** 2;
        dot(
          c,
          f.x,
          f.y,
          f.sz * 1.8,
          f.sz * 0.75,
          f.red ? '#fa3d11' : night > 0.4 ? '#faf2cc' : '#211d19',
          f.angle,
        );
      }
      c.globalAlpha = 1;
      const span = this.radius * (0.74 + 0.12 * night + 0.06 * Math.sin(t * BEAT * 15));
      butterfly(
        c,
        x,
        y + Math.sin(t * BEAT * 15) * span * 0.046,
        span,
        this.angle + 0.17 * Math.sin(t * BEAT * 13),
        t * BEAT,
        this.energy,
        night,
      );
    }
    advance(dt) {
      const steps = Math.ceil(dt * 120);
      for (let i = 0; i < steps; i++) this.tick(dt / steps);
    }
  }
  return { Crowd, PERIOD };
})();
