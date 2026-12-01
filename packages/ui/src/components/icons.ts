// GymBro icon set, copied from the prototype (docs/design/gymbro-prototypes/src/base-icons.js): one family on a 24 px
// grid, round caps and joins, stroke only unless a shape is marked `filled`.
export type IconShape =
  | { readonly kind: 'path'; readonly d: string; readonly filled?: true }
  | { readonly kind: 'circle'; readonly cx: number; readonly cy: number; readonly r: number; readonly filled?: true }
  | { readonly kind: 'rect'; readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly rx: number };

const path = (d: string): IconShape => ({ kind: 'path', d });
const solid = (d: string): IconShape => ({ kind: 'path', d, filled: true });
const circle = (cx: number, cy: number, r: number): IconShape => ({ kind: 'circle', cx, cy, r });
const dot = (cx: number, cy: number, r: number): IconShape => ({ kind: 'circle', cx, cy, r, filled: true });
const rect = (x: number, y: number, width: number, height: number, rx: number): IconShape => ({ kind: 'rect', x, y, width, height, rx });

export const ICONS = {
  today: [path('M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z')],
  cal: [rect(3.5, 5, 17, 15, 3.5), path('M3.5 10h17M8 3v3.5M16 3v3.5')],
  food: [path('M7 3v7.5M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 10.5V21M17.5 21V3c-2.2 1-3.5 3.6-3.5 7 0 2 1 3.5 3.5 3.5')],
  chart: [path('M4 20V4M4 20h16'), path('m7.5 15 3.5-4 3 2.5 5-6')],
  user: [circle(12, 8.5, 3.75), path('M5 20c.9-3.6 3.6-5.5 7-5.5s6.1 1.9 7 5.5')],
  users: [circle(9, 8.5, 3.25), path('M3 19.5c.7-3.2 3-4.9 6-4.9s5.3 1.7 6 4.9M15.5 5.6a3.2 3.2 0 0 1 0 6M17.5 14.8c1.8.5 3 1.9 3.5 4.7')],
  tpl: [rect(5, 3.5, 14, 17, 3), path('M8.5 8.5h7M8.5 12h7M8.5 15.5h4')],
  bell: [path('M6.5 16.5v-5a5.5 5.5 0 0 1 11 0v5l1.5 1.5H5zM10 20.5h4')],
  back: [path('m14.5 5.5-6.5 6.5 6.5 6.5')],
  fwd: [path('m9.5 5.5 6.5 6.5-6.5 6.5')],
  chev: [path('m10 7 5 5-5 5')],
  close: [path('M6.5 6.5l11 11M17.5 6.5l-11 11')],
  check: [path('m5.5 12.5 4.2 4.2 8.8-9.4')],
  plus: [path('M12 5.5v13M5.5 12h13')],
  minus: [path('M5.5 12h13')],
  play: [solid('M8 5.8v12.4a.8.8 0 0 0 1.2.7l10-6.2a.8.8 0 0 0 0-1.4l-10-6.2A.8.8 0 0 0 8 5.8z')],
  search: [circle(10.8, 10.8, 6.3), path('m15.5 15.5 4.5 4.5')],
  history: [path('M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9'), path('M4.5 4.5V9H9M12 8v4.2l2.8 1.8')],
  copy: [rect(8.5, 8.5, 11, 11, 2.5), path('M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2')],
  bolt: [path('M13 3 5.5 13.5H12L11 21l7.5-10.5H12z')],
  dumbbell: [path('M3.5 9.5v5M6.5 7.5v9M17.5 7.5v9M20.5 9.5v5M6.5 12h11')],
  star: [solid('m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z')],
  flame: [path('M12 21c3.6 0 6-2.4 6-5.8 0-3.8-3-5.6-3.6-9.2-2.4 1.4-3.6 3.6-3.4 6-1-.6-1.7-1.6-1.9-2.8C7.4 10.8 6 12.9 6 15.2 6 18.6 8.4 21 12 21z')],
  up: [path('m7 14 5-5 5 5')],
  down: [path('m7 10 5 5 5-5')],
  more: [dot(6, 12, 1), dot(12, 12, 1), dot(18, 12, 1)],
  mail: [rect(3.5, 5.5, 17, 13, 3), path('m4.5 7.5 7.5 5.5 7.5-5.5')],
} as const satisfies Record<string, readonly IconShape[]>;

export type IconName = keyof typeof ICONS;
