// 24 x 24 outlines drawn for this server. The page's CSP blocks external and data images.
const paths = {
  home: 'M4 11.4 12 4.6l8 6.8V19a1 1 0 0 1-1 1h-4.6v-5.4H9.6V20H5a1 1 0 0 1-1-1z',
  sort: 'M3.5 7.3a1.8 1.8 0 0 1 1.8-1.8h3.9l2 2.2h7.5a1.8 1.8 0 0 1 1.8 1.8v7.2a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8zM8.8 13.2h6.2M12.7 10.8l2.4 2.4-2.4 2.4',
  link: 'M10.2 13.8a3.9 3.9 0 0 0 5.5 0l3.1-3.1a3.9 3.9 0 0 0-5.5-5.5l-1.2 1.2M13.8 10.2a3.9 3.9 0 0 0-5.5 0l-3.1 3.1a3.9 3.9 0 0 0 5.5 5.5l1.2-1.2',
  usage: 'M5.5 19.5v-5.8M12 19.5V9.2M18.5 19.5v-15',
  shield: 'M12 3.6 5.2 6.2v5.2c0 4.3 2.8 7.6 6.8 9 4-1.4 6.8-4.7 6.8-9V6.2zM9 11.9l2.2 2.2 3.9-4.1',
  mail: 'M4.8 5.8h14.4a1.3 1.3 0 0 1 1.3 1.3v9.8a1.3 1.3 0 0 1-1.3 1.3H4.8a1.3 1.3 0 0 1-1.3-1.3V7.1a1.3 1.3 0 0 1 1.3-1.3zM4 6.9l8 6 8-6',
  opened:
    'M3.5 10.2 12 4.4l8.5 5.8v8a1.3 1.3 0 0 1-1.3 1.3H4.8a1.3 1.3 0 0 1-1.3-1.3zM3.9 10.6l8.1 5.2 8.1-5.2',
  send: 'M20.5 3.8 10.4 13.9M20.5 3.8l-6.3 16.4-3.8-6.3-6.6-3.5z',
  key: 'M12.6 11.4l7.6-7.6M17.1 6.9l2.7 2.7M14.5 9.5l2 2M12.9 15.1a4.4 4.4 0 1 1-8.8 0 4.4 4.4 0 0 1 8.8 0z',
  lock: 'M6.6 10.8h10.8a1.3 1.3 0 0 1 1.3 1.3v6.6a1.3 1.3 0 0 1-1.3 1.3H6.6a1.3 1.3 0 0 1-1.3-1.3v-6.6a1.3 1.3 0 0 1 1.3-1.3zM8.3 10.8V7.9a3.7 3.7 0 0 1 7.4 0v2.9',
  clock: 'M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4zM12 7.6V12l3 1.9',
  copy: 'M9.6 8.8h8.6a1.3 1.3 0 0 1 1.3 1.3v8.6a1.3 1.3 0 0 1-1.3 1.3H9.6a1.3 1.3 0 0 1-1.3-1.3v-8.6a1.3 1.3 0 0 1 1.3-1.3zM15.7 8.8V5.3A1.3 1.3 0 0 0 14.4 4H5.8a1.3 1.3 0 0 0-1.3 1.3v8.6a1.3 1.3 0 0 0 1.3 1.3h2.5',
  check: 'M5 12.6l4.6 4.6L19 7.4',
  warn: 'M12 4.4 3 19.6h18zM12 10.2v4.2M12 16.9v.2',
  arrow: 'M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5',
  next: 'M9.5 5.8l6.2 6.2-6.2 6.2',
  back: 'M14.5 5.8 8.3 12l6.2 6.2',
  refresh: 'M19.4 11.2a7.5 7.5 0 1 0-.9 4.6M19.8 5.8v5.4h-5.4',
  external: 'M8 16 16.5 7.5M9.5 7.5h7v7',
};

export function icon(name) {
  const space = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(space, 'svg');
  const path = document.createElementNS(space, 'path');
  path.setAttribute('d', paths[name]);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(path);
  return svg;
}
