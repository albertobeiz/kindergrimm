import { icon } from './icons.js';

// Every model fills the same page with its own grid of characters. A model is a
// folder whose view opens on an element and answers to show(dim), deal() and close().
const models = {
  'astra-6.3': { name: 'Astra 6.3', note: 'Graphite and felt', load: () => import('./astra/view.js') },
  'opus-5.6': { name: 'Opus 5.6', note: 'Ink, wood and clay', load: () => import('./opus/view.js') },
};
const [first] = Object.keys(models);

const $ = (id) => document.getElementById(id);
const app = document.body;
let model, dim, view;

function toggleFull(full) {
  app.classList.toggle('expanded', full);
  $('expand').innerHTML = icon(full ? 'collapse' : 'expand');
  $('expand').title = full ? 'Exit expanded view' : 'Expand scene';
  $('expand').setAttribute('aria-label', $('expand').title);
}
$('expand').onclick = () => toggleFull(!app.classList.contains('expanded'));

// Everybody out and another cast in, whichever model is on.
function deal() {
  view?.deal();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $('deal').firstElementChild.animate(
    { rotate: ['0deg', '360deg'] },
    { duration: 700, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
  );
}
$('deal').onclick = deal;

function say(text = '') {
  $('feedback').textContent = text;
  $('feedback').hidden = !text;
}

async function draw() {
  const id = model;
  try {
    if (view?.model !== id) {
      view?.close();
      view?.host.remove();
      view = null;
      say('Preparing characters…');
      const { open } = await models[id].load();
      if (id !== model || view) return;
      const host = document.createElement('div');
      host.className = 'surface';
      $('stage').prepend(host);
      view = { ...open(host), model: id, host };
    }
    await view.show(dim);
    say();
  } catch (e) {
    console.error(e);
    say(
      dim === '3d'
        ? 'Could not open the 3D scene. Check that WebGL is turned on.'
        : 'Could not draw the characters.',
    );
  }
}

for (const [id, { name, note }] of Object.entries(models)) {
  const a = document.createElement('a');
  a.dataset.model = id;
  a.innerHTML = icon('check') + '<span>' + name + '<small>' + note + '</small></span>';
  $('models').append(a);
}
$('models').addEventListener('beforetoggle', () => {
  $('models').style.left = $('model').getBoundingClientRect().left + 'px';
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') toggleFull(false);
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === 'r') deal();
  if (key === 'm') {
    const ids = Object.keys(models);
    location.hash = dim + '/' + ids[(ids.indexOf(model) + 1) % ids.length];
  }
});

function mark(link, href, current) {
  link.href = '#' + href;
  if (current) link.setAttribute('aria-current', 'page');
  else link.removeAttribute('aria-current');
}

// The address is a dimension and a model. Older links carry a scene there instead,
// such as #3d/glances, and open the first model.
function route() {
  const [dimension, id] = location.hash.slice(1).split('/');
  dim = dimension === '3d' ? '3d' : '2d';
  model = Object.hasOwn(models, id) ? id : first;
  app.dataset.dimension = dim;
  app.dataset.model = model;
  for (const a of $('dimension').children) mark(a, a.dataset.dim + '/' + model, a.dataset.dim === dim);
  for (const a of $('models').children) mark(a, dim + '/' + a.dataset.model, a.dataset.model === model);
  document.querySelector('.brand').href = '#2d/' + model;
  $('model').firstChild.textContent = models[model].name;
  $('models').hidePopover();
  document.title = 'DrawAI · ' + models[model].name + ' · ' + dim.toUpperCase();
  draw();
}
window.addEventListener('hashchange', route);
route();
