import { makeRng } from '../rng.js';

// Body cut, eyes, mouth, accessory, dye, fabric, temperament, fur.
export const patterns = {
  bunny: ['Bunny', 0, 0, 0, 0, 0, 0, 1, 1],
  bear: ['Bear', 2, 1, 1, 1, 1, 1, 4, 3],
  cat: ['Cat', 1, 2, 2, 2, 2, 2, 2, 1],
  monster: ['Monster', 3, 3, 3, 3, 3, 3, 3, 2],
  alien: ['Alien', 4, 4, 4, 4, 4, 0, 1, 0],
  slime: ['Slime', 5, 5, 5, 5, 5, 3, 0, 0],
  robot: ['Robot', 6, 6, 6, 6, 6, 2, 1, 0],
  rock: ['Rock', 1, 7, 7, 7, 7, 1, 2, 0],
  humanoid: ['Human', 2, 8, 8, 0, 8, 0, 0, 0],
  wildcard: ['Wildcard', 0, 9, 9, 1, 9, 3, 4, 2],
};

const fields = ['body', 'eyes', 'mouth', 'extras', 'color', 'finish', 'nature', 'fur'];

// Pigment, contrasting cloth, lining. Dark dyes still pick up the light on the nap.
export const dyes = [
  ['#366971', '#af3528', '#c57860'],
  ['#c08045', '#305767', '#e6a36f'],
  ['#353146', '#cd882e', '#b36968'],
  ['#853352', '#dd9b40', '#d49985'],
  ['#749248', '#62375a', '#d99167'],
  ['#508ea0', '#e6ae51', '#afc87b'],
  ['#b95634', '#394c61', '#ce8e46'],
  ['#736a82', '#b34529', '#c6a9a2'],
  ['#e1a476', '#426459', '#a94736'],
  ['#333e66', '#a84a30', '#eab455'],
  ['#dfc99f', '#683748', '#b26c59'],
  ['#933d35', '#324864', '#dc9371'],
  ['#a57799', '#583244', '#d38073'],
  ['#5b7565', '#aa4939', '#e2b277'],
  ['#d09838', '#354c68', '#d57751'],
  ['#4f3648', '#d17733', '#c99287'],
];

export const cuts = [
  // Height, exponent, taper, depth, stance.
  [0.86, 0.91, 0.08, 0.82, 'feet'],
  [0.78, 0.76, 0.14, 0.82, 'feet'],
  [0.92, 0.95, 0.05, 0.87, 'coat'],
  [1, 0.84, -0.09, 0.91, 'feet'],
  [1.12, 0.97, 0.22, 0.85, 'feet'],
  [0.89, 0.82, 0.22, 0.91, 'ball'],
  [0.83, 0.49, 0, 0.79, 'coat'],
  [0.77, 0.95, -0.1, 0.78, 'ball'],
  [1.08, 0.76, 0.12, 0.87, 'coat'],
];
export const fabrics = ['Felt', 'Herringbone', 'Corduroy', 'Fleece'];
export const coats = ['Cropped', 'Fluffy', 'Shaggy', 'Curly'];
const counts = {
  fur: coats.length,
  body: cuts.length,
  eyes: 12,
  mouth: 10,
  extras: 8,
  color: dyes.length,
  finish: fabrics.length,
  nature: 5,
};

export function pattern(id, seed) {
  const rng = makeRng(seed);
  const rolls = Object.fromEntries(
    fields.map((key, i) => [key, seed === undefined ? patterns[id][i + 1] : rng.ri(0, 1e9)]),
  );
  return { dim: '3d', id, rolls };
}
export function design({ id, rolls }) {
  const parts = Object.fromEntries(fields.map((key) => [key, rolls[key] % counts[key]]));
  let [h, e, taper, d, stance] = cuts[parts.body];
  if (id === 'slime') {
    taper += 0.27;
    h += 0.1;
  }
  if (id === 'rock') {
    e = 0.73;
    h *= 0.93;
  }
  if (id === 'robot') e = Math.min(0.59, e);
  if (id === 'humanoid') {
    stance = 'coat';
    e = 0.92;
    taper = 0;
  }
  const [base, trim, lining] = dyes[parts.color];
  return { ...parts, id, rolls, base, trim, lining, h, e, taper, d, stance };
}
