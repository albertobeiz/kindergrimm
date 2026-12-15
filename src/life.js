'use strict';
// A single set of acting notes for portraits, the contact sheet and the crowd.
// Timing in the crowd divides the sixteen second shot exactly.
window.Life = (() => {
  const profiles = {
    shy: {
      label: 'Shy',
      tempo: 1.04,
      stride: 0.86,
      lift: 0.8,
      space: 0.09,
      attention: 0.82,
      alarm: 1.12,
      lean: -0.05,
      lid: 0.035,
    },
    curious: {
      label: 'Curious',
      tempo: 1.08,
      stride: 1,
      lift: 1.07,
      space: -0.12,
      attention: 1.44,
      alarm: 0.71,
      lean: 0.085,
      lid: 0,
    },
    grumpy: {
      label: 'Grumpy',
      tempo: 0.84,
      stride: 1.08,
      lift: 0.74,
      space: -0.055,
      attention: 0.89,
      alarm: 0.45,
      lean: 0.024,
      lid: 0.33,
    },
    skittish: {
      label: 'Skittish',
      tempo: 1.23,
      stride: 0.93,
      lift: 1.23,
      space: 0.14,
      attention: 1.65,
      alarm: 1.48,
      lean: -0.097,
      lid: 0,
    },
    dreamy: {
      label: 'Dreamy',
      tempo: 0.77,
      stride: 0.94,
      lift: 0.88,
      space: 0,
      attention: 0.56,
      alarm: 0.85,
      lean: 0.012,
      lid: 0.46,
    },
  };
  const beat = (Math.PI * 2) / 16;
  const clamp = (x, bound = 1) => Math.min(bound, Math.max(-bound, x));
  const pulse = (x, width) => Math.max(0, 1 - (x / width) ** 2) ** 2;
  const rarities = { moth: 'Moon moth', oracle: 'Oracle', satellite: 'Little planet' };
  function rare(seed) {
    // A grid pick or an undo restores the same rare details.
    const n = Pencil.random(seed ^ 0x5ea170)();
    return n < 0.03 ? Object.keys(rarities)[Math.floor(n * 100)] : null;
  }

  function create(nature) {
    return {
      nature,
      profile: profiles[nature],
      tilt: 0,
      nod: 0,
      smile: 0,
      lids: 0,
      pupil: 0,
      left: 0,
      right: 0,
      glance: 0,
      echo: 0,
      blink: 0,
      swing: 0,
      speed: 0,
      drag: 0,
      drift: 0,
      pose: null,
    };
  }

  // The first actor inclines its head and blinks. The neighbour repeats
  // the gesture a little later, while both still have eye contact.
  function exchange(life, seconds, follower, weight) {
    const age = seconds % 4;
    const lag = follower ? 0.31 / Math.sqrt(life.profile.attention) : 0;
    life.glance = weight * pulse(age - 1.42, 1.2);
    life.echo = weight * (pulse(age - 1.17 - lag, 0.38) - 0.38 * pulse(age - 1.6 - lag, 0.25));
    life.blink = weight * pulse(age - 1.23 - lag, 0.135);
  }

  function act(life, t, dt, phase, x, fear, near, walk, lean) {
    const { nature, profile, echo } = life;
    const u = beat * t;
    const idle = Math.sin(4 * u + phase);
    const twitch = Math.sin(11 * u + phase);
    const question = Math.max(0, Math.sin(3 * u + phase * 7)) ** 4;
    const nervous = nature === 'shy' || nature === 'skittish';
    const squint = nature === 'grumpy';
    const sleepy = nature === 'dreamy';
    const alert = nature === 'curious';
    life.tilt = echo * 0.175 + (alert ? 0.143 : 0.038) * question * x + (sleepy ? 0.09 : 0.019) * idle;
    life.nod =
      -0.068 * echo + (alert ? 0.055 : nervous ? -0.096 : -0.024) * near - (sleepy ? 0.055 * question : 0);
    life.lids = (profile.lid * (0.82 + 0.25 * idle) + 0.09 * Math.max(0, -echo)) * (1 - fear);
    life.pupil =
      0.026 * idle + (alert ? 0.14 : 0.065) * near + (nervous ? 0.11 : 0.04) * fear - 0.039 * question;
    life.smile =
      (nervous ? 1 : squint ? 0.07 : 0.46) *
      Math.min(1, question + 0.82 * Math.abs(echo) + near * 0.66) *
      (1 - fear);
    const raised = (side) =>
      (squint ? -1.6 : 0) +
      fear * 4 +
      0.67 * Math.sin(5 * u + phase + side) +
      (side * x > 0 ? 3.8 : 1.15) * question +
      side * (echo * 2.4 + (alert ? x : 0.45 * x));
    life.left = raised(-1);
    life.right = raised(1);

    // Damped torsion at the roots, then a softer second joint at the tips.
    // Drive both from changes in pose, even for an animal standing still.
    const pose = lean + life.tilt + 0.13 * x - (walk?.sway ?? 0) * 0.115 + 0.16 * fear;
    const kick = pose - (life.pose ?? pose);
    life.pose = pose;
    const wind = 0.022 * idle + 0.012 * twitch - 0.135 * (walk?.drive ?? 0);
    life.speed -= clamp(kick, 0.36) * 11;
    for (let remaining = dt; remaining > 0; remaining -= 1 / 90) {
      const h = Math.min(remaining, 1 / 90);
      life.speed += ((wind - life.swing) * 225 - life.speed * 10) * h;
      life.swing = clamp(life.swing + life.speed * h, 0.34);
      life.drift += ((life.swing + wind - life.drag) * 92 - life.drift * 8) * h;
      life.drag = clamp(life.drag + life.drift * h, 0.46);
    }
  }
  return { profiles, create, act, exchange, rare, rarities };
})();
