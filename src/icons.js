const paths = {
  pencil: 'M4 16 16.3 3.7a2.4 2.4 0 0 1 3.4 0l.6.6a2.4 2.4 0 0 1 0 3.4L8 20l-5 1z M14.5 5.5l4 4 M4 16l4 4',
  cube: 'M12 2 21 7v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
  sliders:
    'M3 7h3m5 0h10M3 17h10m5 0h3 M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  grid: 'M4 3h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1zM15 3h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1zM4 14h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1zM15 14h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1v-5q0-1 1-1z',
  check: 'M5 12l5 5 9-10',
  undo: 'M9 5 3 11l6 6 M3 11h11a6 6 0 0 1 6 6v2',
  redo: 'm15 5 6 6-6 6 M21 11H10a6 6 0 0 0-6 6v2',
  expand: 'M9 4H4v5M15 4h5v5M4 15v5h5m6 0h5v-5',
  collapse: 'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5',
  dice: 'M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4Z M8 8h.1m7.9 0h.1M12 12h.1M8 16h.1m7.9 0h.1',
  down: 'M6 9l6 6 6-6',
};
export function icon(name) {
  return (
    '<svg class="icon ' +
    name +
    '" aria-hidden="true" viewBox="0 0 24 24"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}
for (const host of document.querySelectorAll('[data-icon]')) host.outerHTML = icon(host.dataset.icon);
