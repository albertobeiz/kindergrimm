import { patterns, pattern } from './felt/patterns.js';
import { makeRng } from './rng.js';

// Both studios deal from this one ordered cast.
export const species = Object.fromEntries(Object.entries(patterns).map(([id, [label]]) => [id, label]));

const paperStories = {
  shadows: { title: 'The Shadows', hint: 'Move the lantern. Press and hold to put it out.' },
  umbrella: { title: 'The Umbrella', hint: 'Move the umbrella. Press and hold to whip up the wind.' },
  rip: {
    title: 'The Rip',
    hint: 'Drag to rip the paper and draw every eye.',
  },
};

const feltStories = {
  fuzzballs: {
    title: 'Fuzzballs',
    hint: 'Guide the firefly · Tap to make them jump',
    load: () => import('./felt/meadow.js'),
  },
  express: {
    title: 'The Express',
    hint: 'Drag to turn the camera · Tap to let off steam',
    load: () => import('./felt/express.js'),
  },
  seesaw: {
    title: 'Seesaw',
    hint: 'Tap to launch the next acrobat higher',
    load: () => import('./felt/seesaw.js'),
  },
};

export const stories = { ...paperStories, ...feltStories };
const titles = (list) => Object.fromEntries(Object.entries(list).map(([id, s]) => [id, s.title]));

export const examples = {
  '2d': {
    glances: 'Glances',
    crowd: 'Crowd',
    ...titles(paperStories),
  },
  '3d': { glances: 'Glances', ...titles(feltStories) },
};

export const randomSeed = () => Math.floor(Math.random() * 1e9);

// The species signature stays legible when the rest of the face changes.
// The first entry in each list is the portrait for that species.
const pencilCast = {
  bunny: {
    bodyId: 'fluff',
    extras: 'bunny',
    body: 'round egg pear dumpling',
    eyes: 'round',
    mouth: 'buck v worry tiny',
    finish: 'shag velvet curls spiky',
  },
  bear: {
    bodyId: 'fluff',
    extras: 'bear',
    body: 'loaf round pear bean',
    eyes: 'beads',
    mouth: 'muzzle',
    finish: 'curls shag velvet salt',
  },
  cat: {
    bodyId: 'fluff',
    extras: 'cat',
    body: 'dumpling round pebble loaf',
    eyes: 'cat',
    mouth: 'cat',
    finish: 'striped charcoal salt shag',
  },
  monster: {
    bodyId: 'fluff',
    extras: 'horn',
    body: 'bean round tall square pear',
    eyes: 'cyclops',
    mouth: 'needles fang grin tooth',
    finish: 'spiky curls dapple shag',
  },
  alien: {
    bodyId: 'fluff',
    extras: 'antenna',
    body: 'round egg bean pebble tall',
    eyes: 'trio eclipse hollow glow saucer moth',
    mouth: 'whistle',
    finish: 'dapple',
  },
  slime: {
    bodyId: 'ball',
    extras: 'sprout wilt curl',
    body: 'pear dumpling loaf',
    eyes: 'puppy',
    mouth: 'tiny',
    finish: 'velvet dapple patch',
  },
  robot: {
    bodyId: 'biped',
    extras: 'muffs antenna',
    body: 'square',
    eyes: 'buttons pins visor sparks',
    mouth: 'grit line seam',
    finish: 'patch salt charcoal',
    outfit: 'overalls stripes patch',
  },
  rock: {
    bodyId: 'ball',
    extras: 'crack',
    body: 'pebble loaf square bean',
    eyes: 'suspicious',
    mouth: 'line',
    finish: 'charcoal salt patch',
  },
  humanoid: {
    bodyId: 'biped',
    extras: 'plaits bob fringe',
    body: 'round egg pebble dumpling',
    eyes: 'glasses',
    mouth: 'grin',
    finish: 'velvet salt',
    outfit: 'scarf',
  },
  wildcard: {
    bodyId: 'fluff',
    extras: 'crown',
    body: 'round',
    eyes: 'marbles',
    mouth: 'dot',
    finish: 'spiky',
  },
};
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

export function recipe(dim, id = 'bunny', seed) {
  const felt = pattern(id, seed);
  if (dim === '3d') return { ...felt, seed };
  const rng = makeRng(seed);
  const preset = seed === undefined;
  const free = id === 'wildcard' && !preset;
  const { bodyId: base, ...features } = pencilCast[id];
  const bodyId = free ? rng.pick(Object.keys(Characters.bodies)) : base;
  const { rolls } = Characters.recipe(bodyId, seed);
  function set(key, value) {
    const choices = Characters.choices[key];
    rolls[key] = Characters.withIndex(key, rolls[key], choices.indexOf(value));
  }
  if (!free) {
    for (const [key, list] of Object.entries(features)) {
      const options = list.split(' ');
      if (preset) set(key, options[0]);
      else if (options.length > 1 || key === 'extras' || (key === 'mouth' && ['bear', 'cat'].includes(id)))
        set(key, rng.pick(options));
    }
    if (id === 'robot') set('body', 'square');
    // Keep rare silhouettes for Wildcard. An oracle would lose its ears.
    while (Life.rare(rolls.extras)) rolls.extras += Characters.choices.extras.length;
  }
  // Pair the dye and temperament across media, even after a roll or a grid pick.
  set('color', pigments[felt.rolls.color % pigments.length]);
  rolls.nature = felt.rolls.nature;
  return { dim, id, bodyId, seed, rolls };
}
