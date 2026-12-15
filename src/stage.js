'use strict';
(() => {
  const canvas = document.getElementById('scene'),
    help = document.getElementById('help');
  const args = new URLSearchParams(location.search);
  const offline = args.has('capture');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const crowd = new Flock.Crowd(canvas, Number(args.get('seed') || 7) >>> 0);
  let frame = 0,
    paused = motion.matches && !offline,
    pointerId = null,
    last = 0;
  let dirty = false,
    heldByKey = false;

  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight || innerHeight;
    const dpr = offline ? 1 : Math.min(devicePixelRatio, 2.4, Math.sqrt(4_000_000 / (w * h)));
    if (w > 0 && h > 0 && (w !== crowd.w || h !== crowd.h || dpr !== crowd.dpr)) {
      crowd.size(w, h, dpr);
      crowd.paint();
    }
  }
  function draw(now) {
    frame = 0;
    if (dirty) {
      resize();
      dirty = false;
    }
    if (!paused && !document.hidden && !help.open) {
      const seconds = last ? Math.min(0.067, (now - last) / 1000) : 0;
      crowd.advance(seconds);
      crowd.paint();
      last = now;
      frame = requestAnimationFrame(draw);
    }
  }
  function schedule() {
    last = 0;
    if (!offline && !frame) frame = requestAnimationFrame(draw);
  }
  function wake() {
    if (!paused) return;
    paused = false;
    schedule();
  }
  function point(e) {
    crowd.move(e.clientX / crowd.w, e.clientY / crowd.h);
  }
  function cancel() {
    pointerId = null;
    heldByKey = false;
    crowd.pointer.hold = false;
    crowd.held = 0;
  }
  function save() {
    const link = document.createElement('a');
    link.download = 'drawai-' + crowd.seed + '.png';
    link.href = canvas.toDataURL();
    link.click();
  }
  function startHold() {
    if (crowd.pointer.auto) crowd.move(crowd.pos.x, crowd.pos.y);
    crowd.press();
  }
  function fullscreen() {
    const change = document.fullscreenElement ? document.exitFullscreen() : canvas.requestFullscreen?.();
    change?.catch(() => {});
  }
  resize();
  if (offline) {
    // No browser timers or wall clocks participate in an exported frame.
    window.drawai = crowd;
    return;
  }
  canvas.addEventListener('pointermove', (e) => {
    if (!e.isPrimary || help.open || (pointerId !== null && pointerId !== e.pointerId)) return;
    if (!paused || pointerId !== null) point(e);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || heldByKey) return;
    wake();
    pointerId = e.pointerId;
    canvas.setPointerCapture(pointerId);
    point(e);
    startHold();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (pointerId !== e.pointerId) return;
    point(e);
    pointerId = null;
    crowd.release();
  });
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', (e) => {
    if (pointerId === e.pointerId) cancel();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('blur', cancel);
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || help.open) return;
    const key = e.key.toLowerCase();
    if (key.startsWith('arrow')) {
      const p = crowd.pointer;
      wake();
      crowd.move(
        p.x + 0.045 * ((key === 'arrowright') - (key === 'arrowleft')),
        p.y + 0.045 * ((key === 'arrowdown') - (key === 'arrowup')),
      );
      e.preventDefault();
      return;
    }
    if (e.repeat) return;
    switch (key) {
      case ' ':
        e.preventDefault();
        if (pointerId === null) {
          wake();
          heldByKey = true;
          startHold();
        }
        break;
      case 'r':
        crowd.seed = (Math.random() * 4294967296) >>> 0;
        crowd.size(crowd.w, crowd.h, crowd.dpr);
        crowd.paint();
        break;
      case 'd':
        cancel();
        crowd.direct();
        wake();
        break;
      case 'p':
        paused = !paused;
        schedule();
        break;
      case 'h':
      case '?':
        cancel();
        help.showModal();
        break;
      case 'z':
        crowd.closeup = !crowd.closeup;
        wake();
        break;
      case 'f':
        fullscreen();
        break;
      case 's':
        save();
        break;
    }
  });
  addEventListener('keyup', (e) => {
    if (e.key === ' ' && heldByKey) {
      heldByKey = false;
      crowd.release();
    }
  });
  help.addEventListener('close', schedule);
  addEventListener('resize', () => {
    dirty = true;
    schedule();
  });
  document.addEventListener('visibilitychange', () => {
    cancel();
    schedule();
  });
  schedule();
})();
