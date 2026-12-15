import { stories, examples, species, recipe, randomSeed } from './models.js';
import { show } from './view.js';
import { icon } from './icons.js';

const $ = (id) => document.getElementById(id);
const app = document.body;
const last = { '2d': 'glances', '3d': 'glances' };
const past = [],
  future = [];
let dim,
  example,
  current = { id: 'bunny' };

app.style.setProperty('--paper', 'url(' + Pencil.paper.toDataURL('image/jpeg', 0.84) + ')');

function toggleFull(full) {
  app.classList.toggle('expanded', full);
  $('expand').innerHTML = icon(full ? 'collapse' : 'expand');
  $('expand').title = full ? 'Exit expanded view' : 'Expand scene';
  $('expand').setAttribute('aria-label', $('expand').title);
  for (const node of document.querySelectorAll('header, aside')) node.inert = full;
}
$('expand').onclick = () => toggleFull(!app.classList.contains('expanded'));

function link(el, href, active) {
  el.href = '#' + href;
  if (active) el.setAttribute('aria-current', 'page');
  else el.removeAttribute('aria-current');
}

const picker = $('examples'),
  menu = $('scenes');
function openMenu(open) {
  menu.hidden = !open;
  picker.setAttribute('aria-expanded', open);
}
picker.onclick = () => openMenu(menu.hidden);
menu.onclick = () => openMenu(false);
window.addEventListener('pointerdown', (e) => {
  if (!picker.contains(e.target) && !menu.contains(e.target)) openMenu(false);
});
window.addEventListener('blur', () => openMenu(false));
$('mode').addEventListener('focusout', (e) => {
  if (e.relatedTarget && !$('mode').contains(e.relatedTarget)) openMenu(false);
});
$('mode').addEventListener('keydown', (e) => {
  if (e.target.closest('#make') || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  const down = e.key === 'ArrowDown';
  const next = down ? e.target.nextElementSibling : e.target.previousElementSibling;
  openMenu(true);
  if (e.target === picker) (menu.querySelector('[aria-current]') || menu.firstElementChild).focus();
  else (next || (down ? menu.firstElementChild : menu.lastElementChild)).focus();
});

function nav() {
  openMenu(false);
  for (const item of document.querySelectorAll('[data-dim]')) {
    const next = item.dataset.dim;
    const dest = example ? '/' + (Object.hasOwn(examples[next], example) ? example : last[next]) : '';
    link(item, next + dest, dim === next);
  }
  link($('make'), dim, !example);
  const title = example ? examples[dim][example] : 'Examples';
  picker.querySelector('span').textContent = title;
  picker.setAttribute('aria-label', example ? 'Examples, ' + title : title);
  menu.replaceChildren();
  for (const [id, label] of Object.entries(examples[dim])) {
    const a = document.createElement('a');
    link(a, dim + '/' + id, id === example);
    a.textContent = label;
    if (id === example) a.insertAdjacentHTML('beforeend', icon('check'));
    menu.append(a);
  }
  if (dim === '3d') {
    const game = document.createElement('a');
    game.href = './bureau';
    game.textContent = 'Little Bureau';
    menu.append(game);
  }
  $('random').querySelector('span').textContent = example === 'glances' ? 'New cast' : 'Randomize';
  const hint =
    stories[example]?.hint ||
    (example === 'glances'
      ? dim === '3d'
        ? 'Tap to choose · Press and hold to do the wave'
        : 'Pick a character to open it in the generator'
      : dim === '3d' && !example
        ? 'Tap to wave · Drag to turn'
        : '');
  $('tip').textContent = hint;
  $('tip').hidden = !hint;
  if (app.classList.contains('story')) {
    for (const animation of $('tip').getAnimations()) animation.currentTime = 0;
  }
  const name = example ? examples[dim][example] : 'Generator';
  document.title = 'DrawAI · ' + name + ' ' + dim.toUpperCase();
  $('workspace').setAttribute('aria-label', name + ' ' + dim.toUpperCase());
}

function setupSpecies() {
  $('species').replaceChildren();
  for (const [id, name] of Object.entries(species)) {
    const btn = document.createElement('button');
    btn.className = 'species';
    btn.dataset.species = id;
    btn.setAttribute('aria-label', name);
    btn.innerHTML =
      '<span class="portrait"><img alt="" src="assets/' +
      dim +
      '-' +
      id +
      '.webp">' +
      icon('check') +
      '</span><span>' +
      name +
      '</span>';

    btn.onclick = () => {
      if (id !== current.id) commit({ id });
    };
    $('species').append(btn);
  }
}

// A history entry is a species and its seed. Both views can reconstruct
// their version independently, including a selection from Glances.
function draw() {
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
  if (!example)
    for (const item of $('species').children)
      item.setAttribute('aria-pressed', item.dataset.species === current.id);
  show(dim, example, recipe(dim, current.id, current.seed), ({ id, seed }) => {
    commit({ id, seed });
    location.hash = dim;
  });
}
function commit(next) {
  past.push(current);
  if (past.length > 80) past.shift();
  future.length = 0;
  current = next;
  if (!example) draw();
}
function travel(from, to) {
  if (!from.length) return;
  to.push(current);
  current = from.pop();
  draw();
}
function randomize() {
  if (example === 'glances') draw();
  else if (!example) commit({ id: current.id, seed: randomSeed() });
}
$('undo').onclick = () => travel(past, future);
$('redo').onclick = () => travel(future, past);
$('random').onclick = randomize;
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (menu.hidden) toggleFull(false);
    else {
      openMenu(false);
      picker.focus();
    }
  }
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.key.toLowerCase() === 'r') randomize();
});

// Scene links from before the English rename.
const renamed = {
  miradas: 'glances',
  multitud: 'crowd',
  sombras: 'shadows',
  paraguas: 'umbrella',
  grieta: 'rip',
  pelusas: 'fuzzballs',
  expreso: 'express',
  balancin: 'seesaw',
};

function route() {
  const [dimension, scene] = location.hash.slice(1).split('/');
  if (Object.hasOwn(renamed, scene)) return location.replace('#' + dimension + '/' + renamed[scene]);
  dim = Object.hasOwn(examples, dimension) ? dimension : '2d';
  example = Object.hasOwn(examples[dim], scene) ? scene : null;
  if (example) {
    last[dim] = example;
    app.dataset.example = example;
  } else delete app.dataset.example;
  app.dataset.dimension = dim;
  app.classList.toggle('story', Object.hasOwn(stories, example));
  toggleFull(false);
  window.scrollTo(0, 0);
  nav();
  if (!example) {
    setupSpecies();
  }
  draw();
}
window.addEventListener('hashchange', route);
route();
