import { clamp, ease, mix } from './kit.js';

// What goes on in the cabinet: who looks at whom, who shows off and who jumps.
const pull = (rate, dt) => 1 - Math.exp(-rate * dt);
const between = (a, b) => a + Math.random() * (b - a);
const reach = 0.62;

export function awake(cabinet, still) {
  const { tiles, eye, sun, start } = cabinet;
  const width = cabinet.w / cabinet.unit,
    height = cabinet.h / cabinet.unit;
  let clock = 0,
    plans = [],
    encore = 1.6;
  const later = (delay, run) => plans.push({ at: clock + delay, run });

  for (const tile of tiles) {
    tile.creature.settle();
    tile.mind = {
      look: null,
      bored: 0,
      stray: [0, 0],
      restless: 0,
      blink: between(0.4, 5),
      push: 0,
      speed: 0,
      cheer: -9,
      last: -9,
    };
  }

  // Look at a neighbour, or at you if there is nobody.
  function look(tile, at, time) {
    tile.mind.look = at;
    tile.mind.bored = clock + time;
  }

  function jump(tile, power) {
    const { mind } = tile;
    mind.speed += power * (Math.random() < 0.5 ? -1 : 1);
    mind.blink = 0;
  }

  // Everybody around turns to watch. The loud ones make them jump.
  function perform(tile) {
    const { creature, near, mind } = tile;
    if (creature.life.q >= 0) return;
    creature.life.q = 0;
    mind.last = clock;
    if (still) return;
    for (const other of near)
      later(between(0.1, 0.5), () => look(other, tile, creature.time + between(-0.6, 0.6)));
    if (creature.bang)
      for (const other of tiles) {
        const far = Math.hypot(other.x - tile.x, other.y - tile.y);
        if (far && far < 3.4) later(creature.bang + far * 0.07, () => jump(other, 3.4 / (0.6 + far)));
      }
    later(creature.time * 0.96, () => {
      for (const other of near)
        if (Math.random() < 0.55) later(between(0, 0.35), () => (other.mind.cheer = clock));
    });
  }

  function idle() {
    if (clock > encore) {
      // Whoever has waited longest goes next, give or take.
      const free = tiles
        .filter(({ creature }) => creature.life.q < 0)
        .sort((a, b) => a.mind.last - b.mind.last);
      if (free.length) perform(free[Math.floor(Math.random() * Math.min(6, free.length))]);
      encore = clock + between(2.4, 4.4);
    }
    for (const tile of tiles) {
      const { mind } = tile;
      if (clock < mind.bored) continue;
      const other = tile.near[Math.floor(Math.random() * tile.near.length)];
      if (other && Math.random() < 0.4) {
        const time = between(1.2, 3.2);
        look(tile, other, time);
        // The other one may notice.
        if (Math.random() < 0.6 && clock > other.mind.bored - 0.5)
          later(between(0.3, 0.8), () => look(other, tile, time));
      } else look(tile, null, between(0.8, 3.4));
    }
  }

  function think(tile, dt, pointer) {
    const { creature, mind } = tile,
      { life, eyes, view = [0, 0] } = creature;
    const at = pointer.on ? pointer : clock < mind.bored ? mind.look : null;
    if (!still) {
      life.t += dt;
      if (clock > mind.restless) {
        // Half of the time it just stares at you.
        mind.stray = Math.random() < 0.5 ? [0, 0] : [between(-0.45, 0.45), between(-0.25, 0.3)];
        mind.restless = clock + between(0.7, 2.6);
      }
    }
    if (life.q >= 0 && (life.q += dt) > creature.time) life.q = -1;

    // While its door is shut it waits at the back.
    creature.stand.z = (-tile.deep / 2) * (1 + 0.9 * tile.door);

    // Each eye aims for itself, so they cross when you get too close.
    const quick = pull(16, dt);
    const back = eye.far / (eye.far - creature.stand.z);
    for (const e of eyes) {
      const { m } = e.socket;
      let dx = mind.stray[0],
        dy = mind.stray[1],
        dz = 1;
      if (at) {
        dx = at.x - eye.x - (m[9] - eye.x) * back;
        dy = at.y + (at.h ?? 0) * 0.55 - eye.y - (m[10] - eye.y) * back;
        dz = 0.5;
      }
      dx += view[0] * dz;
      dy += view[1] * dz;
      const [x, y, z] = [0, 3, 6].map(
        (i) => (m[i] * dx + m[i + 1] * dy + m[i + 2] * dz) / (Math.hypot(m[i], m[i + 1], m[i + 2]) || 1),
      );
      const off = Math.hypot(x, y) || 1,
        turn = Math.min(reach, Math.atan2(off, z)) / off;
      e.x += (x * turn - e.x) * quick;
      e.y += (y * turn - e.y) * quick;
    }

    // The head follows the eyes, and whatever is loose follows the head.
    let hx = mind.stray[0] * 0.8,
      hy = mind.stray[1] * 0.8;
    if (at) {
      const dx = at.x - tile.x,
        dy = at.y - tile.y - tile.h * 0.55,
        far = Math.hypot(dx, dy) + 0.5;
      [hx, hy] = [dx / far, dy / far];
    }
    const slow = pull(6, dt),
      before = life.x;
    life.x += (hx - life.x) * slow;
    life.y += (hy - life.y) * slow;
    life.tilt +=
      ((at && !still ? 0.09 * Math.sin(tile.col * 5 + tile.row * 3) : 0) - life.tilt) * pull(3, dt);
    if (still) return;
    mind.speed += (life.x - before) * 5 - (life.sway * 90 + mind.speed * 7) * dt;
    life.sway = clamp(life.sway + mind.speed * dt, -0.45, 0.45);

    const clap = clock - mind.cheer,
      up = clap < 0.62 ? Math.abs(Math.sin((clap / 0.31) * Math.PI)) : 0;
    creature.stand.y = tile.y + up * 0.055 * tile.scale;
    life.joy += ((clap < 1.4 ? 1 : 0) - life.joy) * pull(6, dt);

    mind.blink -= dt;
    if (mind.blink < -0.16) mind.blink = Math.random() < 0.18 ? 0.12 : between(1.6, 6.5);
    life.blink = mind.blink > 0 ? 0 : 1 - Math.abs(mind.blink / 0.08 + 1);
  }

  return {
    perform,
    step(dt, pointer) {
      clock += dt;
      const due = plans.filter(({ at }) => at <= clock);
      plans = plans.filter(({ at }) => at > clock);
      for (const { run } of due) run();
      if (!still && !pointer.on) idle();

      // The sun is wherever you are. Otherwise it wanders.
      const px = clamp(pointer.x / width),
        py = clamp(-pointer.y / height);
      const t = still ? 0 : clock;
      const aim = pointer.on
        ? [mix(-0.62, 0.62, px), mix(0.62, 0.18, py)]
        : [-0.42 + 0.14 * Math.sin(t * 0.17), 0.34 + 0.08 * Math.sin(t * 0.23)];
      const lean =
        pointer.on && !still ? [px - 0.5, 0.5 - py] : [0.22 * Math.sin(t * 0.21), 0.12 * Math.sin(t * 0.16)];
      for (const i of [0, 1]) sun[i] += (aim[i] - sun[i]) * pull(still ? 60 : 3.2, dt);
      eye.x += (start.x + lean[0] * 2.6 - eye.x) * pull(3.2, dt);
      eye.y += (start.y + lean[1] * 1.8 - eye.y) * pull(3.2, dt);

      for (const tile of tiles) think(tile, dt, pointer);
    },
  };
}

// Doors open one after another, from a point outwards.
export function doors(cabinet, from, open, still) {
  const { tiles } = cabinet;
  const far = tiles.map(({ x, y, h }) => Math.hypot(x - from.x, y + h / 2 - from.y));
  const least = Math.min(...far),
    begin = tiles.map(({ door }) => door);
  let time = 0;
  return (dt) => {
    time += dt;
    let moving = false;
    tiles.forEach((tile, i) => {
      const t = still ? 1 : (time - (far[i] - least) * 0.085) / (open ? 0.62 : 0.3);
      tile.door = mix(begin[i], open ? 0 : 1, ease(t));
      if (t < 1) moving = true;
    });
    return moving;
  };
}
