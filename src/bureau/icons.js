// Painted, double-outlined miniatures of the tools on the workbench.
const pictures = {
  ministry:
    '<path fill="#f3bd56" d="M25 5h13l-3 4 3 4H25z"/><path stroke="#f8d78e" d="M24 4v13"/><path fill="#fff0c4" d="M3 22 24 11l21 11v3H3zM6 38h36v4H6zm-3 4h42v3H3z"/><path stroke-width="4" stroke="#ffe3a1" d="M10 26v10m9-10v10m10-10v10m9-10v10"/><circle fill="#cc642e" cx="24" cy="19" r="2"/>',
  coin: '<circle cx="24" cy="25" r="19" fill="#c37a29"/><circle cx="24" cy="22" r="18" fill="#ffcd52"/><circle cx="24" cy="22" r="13" fill="#efa52e" stroke="#cc7926"/><path d="m24 12 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#ffe986" stroke="none"/><path d="M11 16q3-7 12-8" stroke="#fff9bd" stroke-width="3"/>',
  file: '<g transform="rotate(-9 24 24)"><path fill="#b73a29" d="M4 37V9h16l4 4h17v24z"/><path fill="#fff9d8" d="M8 16h31v20H8z"/><path fill="#eb6141" d="M4 39 8 20h36l-4 19z"/><path d="M16 25h13l-1 6H15z" fill="#ffedbc" stroke="none"/></g>',
  seal: '<path fill="#27916c" d="m24 3 5 4 6-1 2 6 6 3-1 6 3 5-4 5v6l-6 2-4 5-6-2-6 2-4-5-6-2v-6l-5-5 3-6-1-6 6-2 2-6 6 1z"/><circle cx="24.5" cy="23.5" r="13" stroke="#78c494"/><path d="m16 24 6 6 11-13" stroke-width="4" stroke="#fff5c8"/>',
  select:
    '<path d="M13 38 6 26q-1-6 4-5l6 5-2-17q0-6 6-4l4 14 1-7q3-4 6 0l1 7 2-4q4-3 6 2v10q0 7-5 11v4l-19 1z" fill="#fff1cd"/><path fill="#cc772b" d="M14 37h22v7H14z"/><path stroke="#c48955" d="M23 23v3m8-3v3"/>',
  counter:
    '<path fill="#97512f" d="M6 25h36v16H6z"/><path fill="#e69f4e" d="M3 22h42v6H3z"/><path fill="#24716b" d="M14 30h20v9H14z"/><path stroke="#ffdc84" d="M19 34h10"/><path fill="#ffcb64" d="M12 12h4v10h-4z"/><path fill="#43a97d" d="M4 13Q4 4 14 4t10 9z"/><path fill="#fff3cd" d="M29 14h12v8H29z"/><path d="M29 18h12"/>',
  belt: '<path d="m4 27 17-17 22 7v9L25 43 4 36z" fill="#24595a"/><path d="m4 27 17-17 22 7-18 17z" fill="#547d79"/><path d="m7 24 21 7m-13-15 21 7" stroke="#173c43"/><path d="m5 28 20 7 18-17" stroke="#f2bc57" stroke-width="3"/><g fill="#eeb953"><circle cx="10" cy="33" r="3.1"/><circle cx="20" cy="36" r="3.1"/></g><path fill="#e8583a" d="m12 18 10-9 13 4-9 10z"/><path stroke="#fff2cb" d="m20 16 6 2"/>',
  press:
    '<path d="M6 34h36v7H6z" fill="#ad4327"/><path d="M5 29q0-5 7-5h24q7 0 7 5v7H5z" fill="#29827c"/><path d="M10 30h28" stroke="#7ab6a0"/><path d="M18 25v-6C5-1 43-1 30 19v6z" fill="#df4228"/><path stroke="#ffab70" stroke-width="3" d="M19 11q0-3 4-3"/><path d="M15 22h18v5H15z" fill="#ffc451"/>',
  archive:
    '<path fill="#76442d" d="M7 10h34v33H7z"/><path d="M6 10V5h36v5z" fill="#c77938"/><path fill="#df9153" d="M10 12h28v13H10zm0 14h28v13H10z"/><path fill="#ffde88" d="M17 14h14v6H17zm0 14h14v6H17z"/><path d="M21 21h6m-6 14h6"/>',
  remove:
    '<path fill="#dc644c" d="M5 27 24 6q3-3 6-1l12 11q2 3 0 5L23 42H14L5 34z"/><path fill="#ffdeaf" d="m5 27 9-10 18 15-9 10H14l-9-8z"/><path d="M16 42h25" stroke-width="3"/><path d="m25 11 4-2 8 7" stroke="#ffa478"/>',
};
const lines = {
  track: 'M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4q0 1 1 1h4m8 0h4q1 0 1-1v-4M7 8h4l2 2h4v6H7z',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  play: 'M7 4 20 12 7 20z',
  fast: 'M3 5l9 7-9 7zm10 0 9 7-9 7z',
  focus: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  help: 'M8 8a4.1 4.1 0 1 1 6.7 3.2Q12 13 12 15 M12 19h.1',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M6 18 18 6',
  muted: 'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m-5 0 5-5',
  sound: 'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q5 6 0 12',
  bin: 'M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7',
};
export function icon(name) {
  const picture = pictures[name];
  const fill = ['play', 'pause', 'fast'].includes(name) ? 'currentColor' : 'none';
  return (
    '<svg aria-hidden="true" viewBox="0 0 ' +
    (picture ? '48 48' : '24 24') +
    '" fill="' +
    fill +
    '" stroke="' +
    (picture ? '#523621' : 'currentColor') +
    '" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
    (picture || '<path d="' + lines[name] + '"/>') +
    '</svg>'
  );
}
