import { office, allowed, completion, equipment, upgradeCost, value, orders, deadline } from './office.js';
import { stage } from './scene.js';
import { icon } from './icons.js';

const $ = (id) => document.getElementById(id);
const canvas = $('office');
const storage = 'drawai.bureau.v1';
const seconds = (t) => t.toFixed(1).replace('.', ',') + ' s';
let sim, world;
try {
  sim = office(JSON.parse(localStorage.getItem(storage)));
} catch {
  sim = office();
}
function save() {
  try {
    localStorage.setItem(storage, sim.save());
  } catch {
    /* Private sessions can still play. */
  }
}
try {
  world = stage(canvas, sim);
} catch (error) {
  $('loading').textContent = 'No se pudo abrir la oficina. Comprueba que WebGL 2 esté disponible.';
  throw error;
}
const { state } = sim;
let speed = 1,
  previousSpeed = 1,
  selected,
  following,
  tool = 'select';
let audio,
  audible = false,
  messageTimer;
function sound(frequency, duration = 0.085, delay = 0) {
  if (!audible) return;
  const time = audio.currentTime + delay;
  const oscillator = audio.createOscillator(),
    gain = audio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(frequency, time);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.77, time + duration);
  gain.gain.setValueAtTime(0.13, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(time);
  oscillator.stop(time + duration);
}
function label(node, text) {
  if (node.textContent !== String(text)) node.textContent = text;
}
function show(message, duration = 2300) {
  clearTimeout(messageTimer);
  label($('message'), message);
  $('message').hidden = false;
  messageTimer = setTimeout(() => {
    $('message').hidden = true;
  }, duration);
}
function setSpeed(next) {
  speed = next;
  if (next) previousSpeed = next;
  for (const button of $('speed').children)
    button.setAttribute('aria-pressed', Number(button.dataset.speed) === next);
}
function center() {
  following = null;
  world.home();
}
const tools = {
  select: 'Explorar',
  counter: 'Ventanilla',
  belt: 'Cinta',
  press: 'Sello',
  archive: 'Archivo',
  remove: 'Borrar',
};
const choose = (kind) => {
  if (state.trial && kind !== 'select') return show('Termina o cancela la prueba para construir.');
  selected = null;
  following = null;
  tool = kind;
  for (const btn of $('build').children) btn.setAttribute('aria-pressed', btn.dataset.tool === tool);
  canvas.classList.toggle('building', tool !== 'select');
  world.highlight(tool !== 'select');
  update();
};
function follow(job) {
  if (!job) return show('Espera a que llegue una carpeta.');
  choose('select');
  following = job.id;
  world.look(job.x, job.z, 0.6, true);
}
function update() {
  const tiles = sim.all(),
    occupied = tiles.filter((c) => c.job);
  const c = occupied.find((c) => c.job.id === following);
  if (following && !c) following = null;
  label($('money'), state.money);
  label($('active'), occupied.length);
  label($('done'), state.done);
  const order = orders[state.order],
    trial = state.trial;
  const end = state.order >= orders.length;
  label(
    $('order-id'),
    state.won ? 'Modo libre' : end ? 'Prueba final · 14 s' : 'Encargo 0' + (state.order + 1),
  );
  label($('order-title'), state.won ? 'Licencias archivadas' : end ? 'La Ventanilla Única' : order.title);
  $('trial').hidden = !end || !!state.won;
  label($('trial'), trial ? 'Cancelar prueba' : 'Iniciar prueba');
  const progress = sim.progress();
  $('meter').hidden = end && !trial;
  $('amount').hidden = end && !trial && !state.won;
  const part = trial ? trial.elapsed / deadline : order ? progress / order.goal : 1;
  $('bar').style.width = Math.min(100, 100 * part) + '%';
  label($('amount'), trial ? seconds(trial.elapsed) : end ? state.done : progress + ' / ' + order.goal);
  $('inspector').hidden = !selected;
  if (selected) {
    const { kind, job, level } = selected;
    const cost = upgradeCost(selected);
    label($('station'), equipment[kind].name);
    label($('level'), kind === 'belt' ? '' : 'Nivel ' + level);
    let status = 'En espera';
    if (!sim.connected(selected))
      status = kind === 'counter' ? 'Falta una ruta al sello y al archivo' : 'Falta una conexión';
    else if (job) {
      status = 'N.º ' + job.id + ' · ' + (job.stamped ? 'Sellado' : 'En trámite');
      if (kind !== 'belt') status += ' · ' + Math.floor(completion(selected) * 100) + ' %';
    }
    label($('status'), status);
    $('track').disabled = !job;
    $('scrap').disabled = !!trial;
    $('scrap').title = 'Desmontar · +' + value(selected) + ' monedas';
    $('upgrade').hidden = kind === 'belt' || level === 2;
    $('upgrade').disabled = !!trial || cost > state.money;
    $('upgrade').title = 'Duplicar la velocidad';
    label($('upgrade').querySelector('span'), cost);
  }
  $('follow').setAttribute('aria-pressed', !!following);
  label($('follow').querySelector('span'), following ? 'Dejar de seguir' : 'Seguir expediente');
  $('follow').setAttribute('aria-label', $('follow').textContent);
  let hint = '';
  if (tool !== 'select') {
    const e = equipment[tool];
    hint = e ? e.price + ' monedas · ' + e.help : 'Toca un puesto o una cinta para recuperar su coste.';
  } else if (c)
    hint =
      (trial?.id === following ? 'Licencia de piedra' : 'Expediente ' + c.job.id) +
      ' · ' +
      equipment[c.kind].name +
      (c.job.stamped ? ' · Sellado' : '');
  else if (!speed) hint = 'En pausa';
  $('hint').hidden = !hint;
  label($('hint'), hint);
}
function edit(x, z, kind) {
  if (!sim.edit(x, z, kind)) {
    if (kind === 'belt' && sim.at(x, z)) return false;
    if (!allowed(x, z)) show('Elige una baldosa libre dentro de la oficina.');
    else if (sim.at(x, z)) show('Esa baldosa ya está ocupada.');
    else if (kind !== 'remove') show('Faltan monedas. Desmonta un puesto para recuperarlas.');
    return false;
  }
  selected = null;
  sound(kind === 'remove' ? 206 : 483);
  return true;
}
function refresh() {
  world.sync();
  update();
  save();
}
function tap(x, y) {
  if (tool !== 'select') {
    const p = world.ground(x, y);
    const target = tool === 'remove' ? world.pick(x, y) : null;
    if (edit(target?.x ?? Math.round(p.x), target?.z ?? Math.round(p.z), tool)) refresh();
    return;
  }
  const hit = world.pick(x, y);
  selected = null;
  if (hit?.root) {
    world.greet(hit);
    following = null;
    const p = hit.root.position;
    world.look(p.x, p.z, p.y + hit.size * hit.doll.bounds.cy, true);
    sound(692);
  } else if (hit?.kind) {
    following = null;
    world.greet(hit);
    if (hit.kind === 'belt' && hit.job) follow(hit.job);
    else selected = hit;
  }
  update();
}

// Fill every crossed tile even when a mouse moves farther than one tile
// between events. Follow the dominant axis first on diagonal drags.
function lay(x, z, from) {
  let a = from?.x ?? x,
    b = from?.z ?? z;
  let changed = false;
  const across = Math.abs(x - a) > Math.abs(z - b);
  while (true) {
    if (edit(a, b, 'belt')) changed = true;
    if (a === x && b === z) break;
    if (a !== x && (across || b === z)) a += Math.sign(x - a);
    else b += Math.sign(z - b);
  }
  if (changed) refresh();
  return { x, z };
}
const pointers = new Map();
let dragging, pinch;
function distance() {
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function hover(x, y) {
  if (tool === 'select') return;
  const p = world.ground(x, y);
  const tile = { x: Math.round(p.x), z: Math.round(p.z) };
  const cell = sim.at(tile.x, tile.z);
  world.highlight(true, tile, tool === 'remove' ? !cell : !cell && state.money >= equipment[tool].price);
  return tile;
}
canvas.onpointerdown = (e) => {
  if (e.button === 2) return;
  canvas.setPointerCapture(e.pointerId);
  const p = { x: e.clientX, y: e.clientY };
  pointers.set(e.pointerId, p);
  if (pointers.size === 1) dragging = { ...p, moved: false };
  else {
    dragging = null;
    pinch = distance();
  }
};
canvas.onpointermove = (e) => {
  const x = e.clientX,
    y = e.clientY;
  const p = pointers.get(e.pointerId);
  const tile = hover(x, y);
  if (!p) return;
  pointers.set(e.pointerId, { x, y });
  if (pointers.size >= 2) {
    const d = distance();
    if (pinch > 0) world.magnify(d / pinch);
    pinch = d;
    return;
  }
  if (!dragging) return;
  if (!dragging.moved && Math.hypot(x - dragging.x, y - dragging.y) < 5) return;
  if (tool === 'belt') {
    const first = world.ground(dragging.x, dragging.y);
    dragging.last = lay(tile.x, tile.z, dragging.last ?? { x: Math.round(first.x), z: Math.round(first.z) });
  } else {
    following = null;
    world.move(p.x - x, p.y - y);
  }
  dragging.moved = true;
};
canvas.onpointerleave = () => world.highlight(tool !== 'select');
canvas.onpointerup = (e) => {
  if (!dragging?.moved && dragging && e.button !== 2) tap(e.clientX, e.clientY);
  dragging = null;
  pointers.delete(e.pointerId);
};
canvas.onpointercancel = (e) => {
  pointers.delete(e.pointerId);
  dragging = null;
};
canvas.oncontextmenu = (e) => {
  e.preventDefault();
  choose('select');
};
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    world.magnify(Math.exp(-Math.min(190, Math.max(-190, e.deltaY)) * 0.0026), e.clientX, e.clientY);
  },
  { passive: false },
);

for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
for (const [i, [kind, name]] of Object.entries(tools).entries()) {
  const b = document.createElement('button');
  b.innerHTML = '<kbd>' + (i + 1) + '</kbd>' + icon(kind) + name;
  b.title = equipment[kind] ? name + ' · ' + equipment[kind].price + ' monedas' : name;
  b.dataset.tool = kind;
  b.setAttribute('aria-label', name);
  b.onclick = () => choose(kind);
  $('build').append(b);
}
for (const btn of $('speed').children) btn.onclick = () => setSpeed(Number(btn.dataset.speed));
$('sound').onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  audible = !audible;
  $('sound').innerHTML = icon(audible ? 'sound' : 'muted');
  $('sound').title = audible ? 'Silenciar' : 'Activar sonido';
  $('sound').setAttribute('aria-label', $('sound').title);
  sound(534);
};
$('plus').onclick = () => world.magnify(1.43);
$('minus').onclick = () => world.magnify(1 / 1.43);
$('home').onclick = center;
$('dismiss').onclick = () => choose('select');
$('scrap').onclick = () => {
  if (edit(selected.x, selected.z, 'remove')) refresh();
};
$('upgrade').onclick = () => {
  if (sim.upgrade(selected)) {
    sound(620);
    sound(919, 0.15, 0.1);
    show('¡Puesto mejorado! Ahora trabaja el doble de rápido.');
    refresh();
  }
};
$('track').onclick = () => follow(selected.job);
$('follow').onclick = () => {
  if (following) return center();
  const c = sim
    .all()
    .find((c) => c.job && (state.trial?.id ? c.job.id === state.trial.id : c.kind === 'counter'));
  follow(selected?.job || c?.job || sim.all().find((c) => c.job)?.job);
};
$('help').onclick = () => $('guide').showModal();
$('resume').onclick = $('close').onclick = () => $('guide').close();
$('guide').onclose = () => label($('reset'), 'Reiniciar partida');
$('reset').onclick = () => {
  if ($('reset').textContent !== 'Confirmar borrado') return label($('reset'), 'Confirmar borrado');
  sim = office();
  save();
  location.reload();
};
$('trial').onclick = () => {
  if (state.trial) {
    sim.cancelTrial();
    center();
  } else if (sim.startTrial()) {
    follow(state.trial);
    setSpeed(1);
    show('Una visita, 14 segundos. ¡La oficina trabaja sola!', 2600);
  } else show('Conecta una ventanilla al sello y al archivo.');
  save();
  update();
};
$('continue').onclick = () => $('diploma').close();
const modal = () => $('guide').open || $('diploma').open;
window.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || modal()) return;
  const k = event.key.toLowerCase();
  if (k === ' ') {
    event.preventDefault();
    if (!event.repeat) setSpeed(speed ? 0 : previousSpeed);
  }
  if (k === 'escape') {
    const resetCamera = following || (!selected && tool === 'select');
    choose('select');
    if (resetCamera) center();
  }
  if (k === 'h') center();
  if (k === '+' || k === '=') world.magnify(1.25);
  if (k === '-') world.magnify(0.8);
  if (/^[1-6]$/.test(k)) choose(Object.keys(tools)[Number(k) - 1]);
});
window.addEventListener('resize', world.resize);
window.addEventListener('pagehide', save);
function dispatch() {
  for (const event of sim.events) {
    if (event.type === 'stamp') sound(131, 0.17);
    if (event.type === 'filed') {
      sound(859, 0.16);
      world.greet(event.c);
      if (event.id === following) {
        center();
        show('¡Expediente ' + event.id + ' archivado!');
      }
      const p = world.screen(event.c.x, 1.69, event.c.z);
      const note = document.createElement('span');
      note.className = 'profit';
      note.style.left = p.x + 'px';
      note.style.top = p.y + 'px';
      note.innerHTML = '+5' + icon('coin');
      canvas.parentNode.append(note);
      note.onanimationend = () => note.remove();
    }
    if (event.type === 'reward') show('¡Encargo cumplido! +' + event.amount + ' monedas');
    if (event.type === 'timeout') {
      show('Se acabó el tiempo. Acorta la línea o mejora los puestos.', 4300);
      center();
    }
    if (event.type === 'won') {
      label($('record'), seconds(state.won));
      $('diploma').showModal();
      for (let i = 0; i < 4; i++) sound([522, 659, 784, 1047][i], 0.33, 0.13 * i);
      save();
    }
  }
  sim.events.length = 0;
}
const tick = 1 / 60;
let accumulator = 0,
  last = performance.now(),
  lastSave = last;
function frame(now) {
  const elapsed = Math.max(0, Math.min(0.35, (now - last) / 1000));
  last = now;
  const dt = modal() || document.hidden ? 0 : elapsed * speed;
  accumulator += dt;
  while (accumulator >= tick && !modal()) {
    sim.tick(tick);
    accumulator -= tick;
    if (sim.events.length) dispatch();
  }
  update();
  world.paint(dt, elapsed, following);
  if (dt && now - lastSave > 3500) {
    save();
    lastSave = now;
  }
  requestAnimationFrame(frame);
}
choose('select');
if (state.trial) follow(state.trial);
$('loading').hidden = true;
if (new URLSearchParams(location.search).has('capture')) window.bureau = { sim, world };
requestAnimationFrame(frame);
