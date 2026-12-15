export const tau = Math.PI * 2;
export const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
export const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export const bump = (age, at, width) => Math.max(0, 1 - ((age - at) / width) ** 2) ** 2;

// Preparation, a short ballistic arc and a soft landing. A delayed reply
// has the same timing as the first gesture, coloured by its own temperament.
export function react(life, age, side = 1, power = 1) {
  const { nature, profile } = life;
  const shy = nature === 'shy',
    grump = nature === 'grumpy',
    sleepy = nature === 'dreamy';
  const time = age * (sleepy ? 0.77 : grump ? 0.88 : profile.tempo);
  if (time < 0 || time > 1.65 || !power) return {};
  const beat = (peak, width) => power * bump(time, peak, width);
  const height = shy ? 0.084 : grump ? 0.053 : nature === 'skittish' ? 0.459 : 0.31;
  const flight = 0.34 + height * 0.56;
  const land = 0.205 + flight,
    u = clamp((time - 0.205) / flight);
  const rise = 4 * u * (1 - u) * power;
  const flinch = beat(0.135, 0.138);
  const greet = beat(0.516, 0.527) + beat(1.11, 0.437) * 0.59;
  const sway = side * (grump ? 0.26 : 0.13) * Math.sin(time * (grump ? 24 : 12)) * greet;
  return {
    lift: height * rise,
    squeeze:
      0.154 * flinch - 0.049 * rise + 0.126 * beat(land + 0.063, 0.143) - 0.023 * beat(land + 0.235, 0.141),
    tilt: sway + (shy ? 0.245 : grump ? -0.095 : 0.065) * side * greet,
    blink: Math.max(flinch, beat(land + 0.045, 0.089), shy ? 0.92 * beat(0.62, 0.44) : 0),
    flare: 0.83 * rise + 0.32 * beat(land, 0.19),
    smile: grump ? 0 : greet,
    wave: greet * (shy ? 0.63 : grump ? 0.43 : 1),
    hand: side,
    both: shy || nature === 'skittish',
    wiggle: 0.31 * Math.sin(time * 22) * greet,
  };
}

// A travelling front. The receiver looks back at its immediate neighbour
// just before responding. Keep the impact point independent of the cursor.
export function ripple(life, age, dx, dy) {
  const distance = Math.hypot(dx, dy);
  const local = age - distance * 0.128;
  const side = dx > 0 ? -1 : 1;
  const action = react(life, local, side, 1 / (1 + distance * 0.061));
  const attention = bump(local, 0.235, 0.555);
  return { ...action, attention, x: distance > 0 ? -dx / distance : 0, y: distance > 0 ? -dy / distance : 0 };
}

export function duet(life, t, index, count, quiet = false) {
  const cycle = Math.floor(t / 3.5);
  const odd = cycle % 2;
  const right = (index + odd) % 2 === 0;
  const peer = index + (right ? 1 : -1);
  const paired = peer >= 0 && peer < count;
  const answer = cycle % 4 < 2 !== right;
  const time = (t % 3.5) - (Math.min(index, peer) % 4) * 0.13;
  Life.exchange(life, time, answer, paired && !quiet ? 1 : 0);
  if (!paired || quiet) return {};
  const side = right ? 1 : -1;
  const age = time - (answer ? 0.935 : 0.42);
  const w = bump(age, 0.63, 0.625);
  return {
    x: side,
    attention: life.glance,
    wave: w * 0.76,
    hand: side,
    wiggle: 0.32 * w * Math.sin(age * 18),
    tilt: -side * bump(age, 0.43, 0.417) * 0.146,
    smile: w,
    squeeze: 0.068 * bump(age, 0.36, 0.25),
    flare: 0.16 * w,
  };
}

// One half-cycle is a grounded step. During contact the foot exactly
// counters travel of the root. Only the returning foot leaves the floor.
export function foot(phase, side, amount) {
  const t = (phase + (side > 0 ? 0.5 : 0)) % 1;
  const v = clamp((t - 0.5) * 2);
  return {
    offset: amount * 0.196 * (t <= 0.5 ? 1 - 4 * t : 2 * ease(v) - 1),
    lift: 0.163 * Math.sin(Math.PI * v) * Math.abs(amount),
  };
}
