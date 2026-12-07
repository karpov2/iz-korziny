const paths = {
  zoom: 'M15 15l5 5M10.5 5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM8 10.5h5m-2.5-2.5v5',
  rinse: 'M3 10h18l-2 9H5l-2-9Zm0 3H1m20 0h2M8 5l-1 2m6-3-1 2m6-1-1 2M9 14h.01m3 2h.01m3-2h.01',
  water: 'M12 3c2 4 6 7.5 6 12a6 6 0 0 1-12 0c0-4.5 4-8 6-12Zm-3 13a3 3 0 0 0 2 2',
  pot: 'M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-7Zm-2 3h2m16 0h2M3 10h18M7 7h10m-5 0V4m-2 0h4',
  prep: 'M16 3h4v6H7a4 4 0 0 1 4-4h5V3ZM4 18h16m-13-4 4 4m1-4 4 4',
  fish: 'M17 12c-3 5-8 6-12 0 4-6 9-5 12 0Zm0 0 4-3v6l-4-3Zm-8 0h.01',
  peas: 'M20 5c-3 1-8-1-13 4-3 3-4 6-4 10 5 0 8-1 11-4 4-3 4-7 6-10ZM8 14h.01m3-2h.01m3-2h.01',
  drain: 'M4 8h16a8 8 0 0 1-16 0Zm-2 0h2m16 0h2m-10 8v3m-4-2-1 2m10-2 1 2M9 11h.01m3 1h.01m3-1h.01',
  mix: 'M4 12h16a8 8 0 0 1-16 0Zm10 0 4-8a2 2 0 1 1 3 2l-4 6M9 20h6',
  check: 'm5 12 4 4L19 6',
  timer: 'M12 8v5l3 2M9 2h6m5 4 1 1m0 6a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
};

export function cookIcon(name, className) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
