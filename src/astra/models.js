import { pattern } from './felt/patterns.js';
import { makeRng } from '../rng.js';

export const randomSeed = () => Math.floor(Math.random() * 1e9);

// The traits that keep a species legible while the rest of the face changes.
// Anything not listed here is free. Wildcard fixes nothing, not even the body.
const pencilCast = {
  bunny: {
    bodyId: 'fluff',
    extras: 'bunny',
    body: 'round egg pear dumpling',
    mouth: 'buck v worry tiny',
    finish: 'shag velvet curls spiky',
  },
  bear: {
    bodyId: 'fluff',
    extras: 'bear',
    body: 'loaf round pear bean',
    mouth: 'muzzle',
    finish: 'curls shag velvet salt',
  },
  cat: {
    bodyId: 'fluff',
    extras: 'cat',
    body: 'dumpling round pebble loaf',
    mouth: 'cat',
    finish: 'striped charcoal salt shag',
  },
  monster: {
    bodyId: 'fluff',
    extras: 'horn',
    body: 'bean round tall square pear',
    mouth: 'needles fang grin tooth',
    finish: 'spiky curls dapple shag',
  },
  alien: {
    bodyId: 'fluff',
    extras: 'antenna',
    body: 'round egg bean pebble tall',
    eyes: 'trio eclipse hollow glow saucer moth',
  },
  slime: {
    bodyId: 'ball',
    extras: 'sprout wilt curl',
    body: 'pear dumpling loaf',
    finish: 'velvet dapple patch',
  },
  robot: {
    bodyId: 'biped',
    extras: 'muffs antenna',
    eyes: 'buttons pins visor sparks',
    mouth: 'grit line seam',
    finish: 'patch salt charcoal',
    outfit: 'overalls stripes patch',
    body: 'square',
  },
  rock: {
    bodyId: 'ball',
    extras: 'crack',
    body: 'pebble loaf square bean',
    finish: 'charcoal salt patch',
  },
  humanoid: {
    bodyId: 'biped',
    extras: 'plaits bob fringe',
    body: 'round egg pebble dumpling',
    finish: 'velvet salt',
  },
  wildcard: {},
};
export const species = Object.keys(pencilCast);

const pigments = [
  'petrol',
  'ochre',
  'aubergine',
  'wine',
  'sage',
  'teal',
  'rust',
  'lilac',
  'clay',
  'indigo',
  'ivory',
  'wine',
  'blush',
  'sage',
  'ochre',
  'soot',
];

export function recipe(dim, id, seed) {
  const felt = pattern(id, seed);
  if (dim === '3d') return { ...felt, seed };
  const rng = makeRng(seed);
  const { bodyId = rng.pick(Object.keys(Characters.bodies)), ...features } = pencilCast[id];
  const { rolls } = Characters.recipe(bodyId, seed);
  function set(key, value) {
    rolls[key] = Characters.withIndex(key, rolls[key], Characters.choices[key].indexOf(value));
  }
  for (const [key, list] of Object.entries(features)) set(key, rng.pick(list.split(' ')));
  // Keep rare silhouettes for Wildcard. An oracle would lose its ears.
  if (id !== 'wildcard') while (Life.rare(rolls.extras)) rolls.extras += Characters.choices.extras.length;
  // Pair the dye and temperament across media.
  set('color', pigments[felt.rolls.color % pigments.length]);
  rolls.nature = felt.rolls.nature;
  return { dim, id, bodyId, seed, rolls };
}
