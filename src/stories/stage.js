import { create as shadows } from './shadows.js';
import { create as umbrella } from './rain.js';
import { create as rip } from './tear.js';
import { clamp, period } from './paper.js';

const scenes = { shadows, umbrella, rip };

// One clock for direct manipulation, the automatic performance and export.
export function play(surface, name, hint, create3D) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute(
    'aria-label',
    hint + ' Arrows to move, space to press, P to pause and D to return to autoplay.',
  );
  canvas.setAttribute('aria-describedby', 'tip');
  canvas.tabIndex = 0;
  surface.append(canvas);
  const c = create3D ? null : canvas.getContext('2d', { alpha: false });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const query = new URLSearchParams(location.search);
  const capture = query.has('capture');
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const input = { x: 0.5, y: 0.5, down: false, manual: false, idle: 0 };
  let frame = 0,
    last = 0,
    scene,
    pressed = null,
    paused = motion.matches,
    seed = Number(query.get('seed') ?? 7) >>> 0;
  const film = {
    canvas,
    period,
    input,
    time: 0,
    get scene() {
      return scene;
    },
    advance(dt) {
      const n = Math.ceil(dt * 60);
      for (let j = 0; j < n; j++) {
        this.time += dt / n;
        if (!input.down) {
          input.idle += dt / n;
          if (input.idle > 4) input.manual = false;
        }
        scene.step(this.time, dt / n, input);
      }
    },
    paint() {
      if (!c) return scene.paint();
      c.save();
      c.scale(canvas.width / scene.w, canvas.height / scene.h);
      c.lineCap = c.lineJoin = 'round';
      scene.paint(c, this.time, input);
      c.restore();
    },
  };
  function size(force = false) {
    const width = surface.clientWidth,
      height = surface.clientHeight;
    if (!width || !height) return;
    const dpr = capture
      ? 1
      : Math.min(devicePixelRatio, 2.4, Math.sqrt((create3D ? 1.7e6 : 4e6) / (width * height)));
    const pw = Math.round(width * dpr),
      ph = Math.round(height * dpr);
    if (!force && scene && canvas.width === pw && canvas.height === ph) return;
    canvas.width = pw;
    canvas.height = ph;
    const k = 720 / Math.min(height, width);
    if (create3D && scene) {
      if (force) scene.recast(seed);
      scene.resize();
    } else {
      scene?.dispose();
      scene = create3D ? create3D(canvas, seed, capture) : scenes[name](width * k, height * k, dpr / k, seed);
    }
    scene.step(film.time, 0, input);
    film.paint();
  }
  function draw(now) {
    frame = 0;
    if (paused || document.hidden || capture) return;
    if (last) film.advance(Math.min(0.075, (now - last) / 1000));
    film.paint();
    last = now;
    frame = requestAnimationFrame(draw);
  }
  function resume() {
    paused = false;
    if (!frame && !capture) {
      last = 0;
      frame = requestAnimationFrame(draw);
    }
  }
  function point(x, y, kind) {
    input.x = clamp(x);
    input.y = clamp(y);
    input.idle = 0;
    input.manual = true;
    if (kind === 'start') input.down = true;
    if (kind === 'end') input.down = false;
    scene.pointer?.(kind, input, film.time);
    if (kind === 'start') resume();
  }
  function pointer(e, kind) {
    const box = canvas.getBoundingClientRect();
    point((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height, kind);
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (pressed !== null || e.button !== 0 || !e.isPrimary) return;
      pressed = e.pointerId;
      canvas.setPointerCapture(pressed);
      pointer(e, 'start');
    },
    options,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.isPrimary && (pressed === null || pressed === e.pointerId)) pointer(e, 'move');
    },
    options,
  );
  function release() {
    if (!input.down) return;
    pressed = null;
    point(input.x, input.y, 'end');
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(
      type,
      (e) => {
        if (pressed === e.pointerId) {
          if (type === 'pointerup') pointer(e, 'move');
          release();
        }
      },
      options,
    );
  window.addEventListener('blur', release, options);
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target.closest('input,header') ||
        (e.key === ' ' && e.target.closest('button,a'))
      )
        return;
      const key = e.key.toLowerCase();
      if (key.startsWith('arrow')) {
        e.preventDefault();
        resume();
        const dx = (key === 'arrowright') - (key === 'arrowleft');
        const dy = (key === 'arrowdown') - (key === 'arrowup');
        if (scene.pan) scene.pan(dx, dy, film.time);
        else point(input.x + 0.045 * dx, input.y + 0.05 * dy, 'move');
      } else if (key === ' ') {
        e.preventDefault();
        if (!input.down) point(input.x, input.y, 'start');
      } else if (!e.repeat) {
        if (key === 'p') {
          if (paused) resume();
          else paused = true;
        }
        if (key === 'r') {
          seed = (seed + 1) >>> 0;
          size(true);
        }
        if (key === 'd') {
          release();
          input.manual = false;
          film.time = 0;
          size(true);
          resume();
        }
      }
    },
    options,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.key === ' ' && pressed === null) release();
    },
    options,
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      last = 0;
      if (!paused && !document.hidden) resume();
    },
    options,
  );
  motion.addEventListener(
    'change',
    () => {
      if (motion.matches) paused = true;
      else resume();
    },
    options,
  );
  const observer = new ResizeObserver(() => size());
  size();
  observer.observe(surface);
  if (capture) window.drawai = film;
  else if (!paused) resume();
  return {
    dispose() {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      scene?.dispose();
      if (capture && window.drawai === film) delete window.drawai;
    },
  };
}
