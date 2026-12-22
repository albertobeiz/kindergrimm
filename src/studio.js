import { show } from './view.js';
import { icon } from './icons.js';

const app = document.body;
const expand = document.getElementById('expand');
let dim;

app.style.setProperty('--paper', 'url(' + Pencil.paper.toDataURL('image/jpeg', 0.84) + ')');

function toggleFull(full) {
  app.classList.toggle('expanded', full);
  expand.innerHTML = icon(full ? 'collapse' : 'expand');
  expand.title = full ? 'Exit expanded view' : 'Expand scene';
  expand.setAttribute('aria-label', expand.title);
}
expand.onclick = () => toggleFull(!app.classList.contains('expanded'));

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') toggleFull(false);
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.key.toLowerCase() === 'r') show(dim);
});

// Older links carry a scene after the dimension, such as #3d/glances.
function route() {
  dim = location.hash.slice(1).split('/')[0] === '3d' ? '3d' : '2d';
  app.dataset.dimension = dim;
  for (const item of document.querySelectorAll('[data-dim]')) {
    if (item.dataset.dim === dim) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  document.title = 'DrawAI · ' + dim.toUpperCase();
  toggleFull(false);
  show(dim);
}
window.addEventListener('hashchange', route);
route();
