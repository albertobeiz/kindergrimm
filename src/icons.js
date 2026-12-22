const paths = {
  pencil: 'M4 16 16.3 3.7a2.4 2.4 0 0 1 3.4 0l.6.6a2.4 2.4 0 0 1 0 3.4L8 20l-5 1z M14.5 5.5l4 4 M4 16l4 4',
  cube: 'M12 2 21 7v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
  expand: 'M9 4H4v5M15 4h5v5M4 15v5h5m6 0h5v-5',
  down: 'M6 9l6 6 6-6',
  check: 'M5 12l5 5 9-10',
  collapse: 'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5',
  refresh: 'M4 11a8 8 0 0 1 14.9-3.6M20 3.5v4.7h-4.7 M20 13a8 8 0 0 1-14.9 3.6M4 20.5v-4.7h4.7',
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
