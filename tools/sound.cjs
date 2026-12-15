// A 16-second miniature for the film only. Synthesize the paper, plucks and
// footsteps locally. No samples or recordings needed.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const rate = 48000,
  seconds = 16,
  size = seconds * rate;
const mix = new Float32Array(size * 2);
const tau = Math.PI * 2;
let seed = 727;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function voice(at, length, pan, volume, sample) {
  const first = Math.round(at * rate);
  const left = Math.sqrt(0.5 - 0.5 * pan),
    right = Math.sqrt(0.5 + 0.5 * pan);
  for (let n = 0; n < length * rate; n++) {
    const i = ((first + n + size) % size) * 2,
      t = n / rate;
    const value = volume * sample(t, t / length) * Math.min(1, t * 900, (length - t) * 90);
    mix[i] += value * left;
    mix[i + 1] += value * right;
  }
}
function note(at, midi, volume, pan = 0, duration = 0.91) {
  const pitch = 440 * 2 ** ((midi - 69) / 12);
  voice(at, duration, pan, volume, (t, u) => {
    const a = tau * pitch * t;
    const struck =
      Math.sin(a + 0.22 * Math.exp(-32 * t)) +
      0.42 * Math.sin(2.006 * a) * Math.exp(-8 * t) +
      0.24 * Math.sin(3.018 * a) * Math.exp(-12 * t) +
      0.18 * Math.sin(a * 5.31) * Math.exp(-40 * t);
    return struck * (1 - Math.exp(-510 * t)) * Math.exp(-5 * u);
  });
}
function air(at, duration, pan, vol, cut) {
  let high = 0,
    low = 0;
  voice(at, duration, pan, vol, (t, u) => {
    high += cut * (rand() * 2 - 1 - high);
    low += cut * 0.2 * (high - low);
    return (high - low) * Math.sin(Math.PI * u) ** 2;
  });
}
function pop(at, pitch, pan, v) {
  voice(
    at,
    0.19,
    pan,
    v,
    (t, u) => Math.sin(tau * pitch * (t - 0.008 * (1 - Math.exp(-70 * t)))) * Math.exp(-8 * u),
  );
}
// Wing rustle follows the same oscillator as the four inked wings.
let prev = 1;
for (let i = 0; i < seconds * 1000; i++) {
  const t = i / 1000,
    b = (tau * t) / 16;
  const phase = Math.cos(53 * b + Math.sin(13 * b) * 1.6);
  if (prev >= 0 && phase < 0)
    air(t - 0.045, 0.115, 0.39 * Math.sin(3 * b), t > 8 && t < 11 ? 0.013 : 0.036, 0.37);
  prev = phase;
}
const motif = [
  [0, 50, 0.22],
  [0.19, 69, 0.13],
  [0.49, 74, 0.12],
  [0.78, 76, 0.1],
  [1.13, 78, 0.2],
  [1.51, 81, 0.16],
  [1.8, 64, 0.1],
  [2, 43, 0.22],
  [2.28, 74, 0.15],
  [2.63, 71, 0.16],
  [3, 69, 0.165],
  [3.32, 66, 0.12],
  [3.62, 64, 0.13],
  [4, 47, 0.23],
  [4.5, 62, 0.13],
  [4.81, 66, 0.18],
  [5.16, 71, 0.18],
  [5.66, 74, 0.12],
  [6, 45, 0.21],
  [6.3, 76, 0.2],
  [6.68, 73, 0.13],
  [7.27, 69, 0.16],
  [7.6, 64, 0.125],
  [8, 50, 0.17],
  [8.46, 57, 0.09],
  [9.28, 86, 0.065],
  [9.49, 81, 0.07],
  [10.13, 78, 0.08],
  [10.65, 38, 0.22],
  [10.9, 62, 0.2],
  [11.17, 69, 0.17],
  [11.51, 74, 0.12],
  [12, 47, 0.22],
  [12.28, 71, 0.12],
  [12.63, 69, 0.14],
  [13, 66, 0.16],
  [13.31, 64, 0.13],
  [13.68, 62, 0.14],
  [14, 45, 0.2],
  [14.5, 64, 0.14],
  [14.74, 69, 0.12],
  [15.29, 73, 0.11],
];
for (const [t, n, v] of motif) note(t, n, v, (rand() - 0.5) * 0.8, n < 58 ? 1.8 : 0.94);
for (const [time, pan] of [
  [3.92, -0.55],
  [10.64, 0.06],
  [13.71, 0.31],
]) {
  pop(time, 140, pan, 0.27);
  air(time - 0.05, 0.56, pan, 0.14, 0.075);
  for (let j = 0; j < 52; j++) {
    const spread = rand();
    const x = (1 - spread) * pan + spread * (rand() * 2 - 1);
    pop(time + 0.08 + spread * 0.55, 340 + rand() * 960, x, 0.014 + rand() * 0.028);
    air(time + 0.12 + spread * 0.6, 0.08, x, 0.044, 0.51);
  }
}
air(8.52, 1.14, 0, 0.135, 0.037);
air(10.03, 0.82, 0, 0.133, 0.071);
// Circular reflections preserve the tail across the end of the loop.
for (const [lag, gain] of [
  [0.073, 0.164],
  [0.126, 0.12],
  [0.249, 0.097],
  [0.374, 0.068],
]) {
  const dry = mix.slice();
  for (let i = 0; i < size * 2; i++)
    mix[i] += gain * dry[((i + size * 2 - Math.round(lag * rate) * 2) % dry.length) ^ 1];
}
let peak = 0;
for (const s of mix) peak = Math.max(peak, Math.abs(s));
for (let i = 0; i < mix.length; i++) mix[i] = 0.47 * Math.tanh((mix[i] * 1.65) / peak);
const input = path.resolve(process.argv[2] || 'renders/drawai-7-1080x1350-60.mp4');
const result = spawnSync(
  'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    input,
    '-f',
    'f32le',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-i',
    'pipe:0',
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    path.join(path.dirname(input), 'drawai-x.mp4'),
  ],
  { input: Buffer.from(mix.buffer), stdio: ['pipe', 'inherit', 'inherit'] },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
