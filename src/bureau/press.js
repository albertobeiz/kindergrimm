import { joint } from '../felt/cloth.js';
import { star } from '../felt/theatre.js';
import { ease, bump } from '../felt/movement.js';
import { ink, brass, teal, red, mint } from './room.js';

export function sealPress(kit, g, completion, stampPoint = 0.72) {
  const { block, drum, bead, put, shade, glow } = kit;
  const gold = '#ffcb62',
    dark = '#123e45';
  shade(g, 0, 0.014, 0, 2.45, 2.14, 0.73);
  block(g, 0, 0.107, 0, 1.122, 0.204, 1.04, dark, 0.069);
  block(g, 0, 0.23, 0, 1.147, 0.07, 1.046, brass, 0.026);
  block(g, 0, 0.299, 0, 1.066, 0.099, 0.988, ink, 0.036);
  for (const s of [-1, 1]) {
    const x = 0.523 * s;
    for (const z of [-0.39, 0.39]) {
      drum(g, x, 0.784, z, 0.061, 0.076, 0.994, brass);
      for (const y of [0.432, 1.134]) {
        drum(g, x, y, z, 0.119, 0.115, 0.207, teal);
        drum(g, x, y + 0.086, z, 0.128, 0.128, 0.044, gold);
        drum(g, x, y - 0.103, z, 0.134, 0.134, 0.059, brass);
      }
    }
  }
  block(g, 0, 1.276, 0, 1.344, 0.285, 1.038, teal, 0.096);
  block(g, 0, 1.376, 0, 1.363, 0.052, 1.062, brass, 0.021);
  block(g, 0, 1.421, 0, 1.242, 0.059, 0.926, mint, 0.026);
  drum(g, 0, 1.294, 0.522, 0.201, 0.201, 0.051, brass, 'z');
  drum(g, 0, 1.294, 0.551, 0.163, 0.163, 0.029, dark, 'z');
  put(g, star(0.11, 0.023), 0, 1.293, 0.574, gold);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      drum(g, s * (0.297 + i * 0.1), 1.26, 0.524, 0.028, 0.028, 0.016, gold, 'z', 'thread', 8);
  drum(g, 0, 1.488, 0, 0.293, 0.329, 0.116, brass);
  drum(g, 0, 1.552, 0, 0.237, 0.25, 0.064, dark);
  const ram = joint(g);
  drum(ram, 0, 1.35, 0, 0.17, 0.173, 1.001, brass);
  drum(ram, 0, 0.909, 0, 0.28, 0.417, 0.151, brass);
  drum(ram, 0, 0.79, 0, 0.414, 0.433, 0.099, dark);
  drum(ram, 0, 0.734, 0, 0.4, 0.4, 0.044, red);
  drum(ram, 0, 1.91, 0, 0.184, 0.147, 0.334, red, 'y', 'enamel');
  bead(ram, [0, 2.194, 0], [0.371, 0.385, 0.366], red, 'enamel', { detail: 32 });
  drum(ram, 0, 1.831, 0, 0.206, 0.198, 0.057, '#921f1b', 'y', 'enamel');
  drum(ram, 0, 1.792, 0, 0.21, 0.207, 0.049, gold);
  const flash = glow(g, 0, 0.481, 0.23, '#ffbe37', 1.36);
  return () => {
    const progress = completion();
    const age = progress - stampPoint;
    const fall = ease((age + 0.118) / 0.118) - ease((age - 0.027) / 0.18);
    ram.position.y = -0.307 * fall + 0.038 * bump(age, -0.131, 0.063) + 0.042 * bump(age, 0.22, 0.048);
    flash.material.opacity = 0.78 * bump(age, 0.007, 0.047);
  };
}
