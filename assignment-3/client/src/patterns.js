// Geometric patterns from Middle Eastern, South Asian and Central Asian craft, as SVG pattern tiles.
// Each session gets one, chosen from its id, so the same session always wears the same pattern
// and neighbouring cards look different. Colour comes from the session's track.

const r1 = (n) => Math.round(n * 10) / 10;
const poly = (pts) => `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join(' L')} Z`;
const star = (cx, cy, rOut, rIn, points, turn = 0) => poly(Array.from({ length: points * 2 }, (_, i) => {
  const a = turn + (i * Math.PI) / points - Math.PI / 2;
  const r = i % 2 ? rIn : rOut;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}));
const circle = (cx, cy, r) => `M${r1(cx - r)} ${r1(cy)} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0`;

/** Each family: name, region, tile size, and paths split into lines (stroked) and fills (solid). */
export const FAMILIES = [
  {
    name: 'Khatam star', region: 'Persia and the Arab world', w: 40, h: 40, angles: [0, 22.5, 45],
    lines: [star(20, 20, 13, 8.5, 8), 'M0 0 L9 9 M40 0 L31 9 M0 40 L9 31 M40 40 L31 31', 'M20 0 V6 M20 34 V40 M0 20 H6 M34 20 H40'],
    fills: [circle(20, 20, 2.6)],
  },
  {
    name: 'Zellige star', region: 'Morocco and Andalusia', w: 34.6, h: 60, angles: [0, 90],
    lines: [star(17.3, 15, 10, 5.8, 6), star(0, 45, 10, 5.8, 6), star(34.6, 45, 10, 5.8, 6), 'M17.3 25 L17.3 35 M7.3 50 L0 55 M27.3 50 L34.6 55'],
    fills: [circle(17.3, 15, 2), circle(0, 45, 2), circle(34.6, 45, 2)],
  },
  {
    name: 'Jali lattice', region: 'Mughal India and Pakistan', w: 32, h: 48, angles: [0, 90],
    lines: ['M0 0 C0 12 16 12 16 24 C16 36 32 36 32 48', 'M32 0 C32 12 16 12 16 24 C16 36 0 36 0 48'],
    fills: [circle(16, 0, 2.4), circle(16, 48, 2.4), circle(0, 24, 2.4), circle(32, 24, 2.4)],
  },
  {
    name: 'Ajrak block print', region: 'Sindh', w: 36, h: 36, angles: [0, 45],
    lines: [circle(12, 18, 6), circle(24, 18, 6), circle(18, 12, 6), circle(18, 24, 6), 'M0 0 H36 M0 0 V36'],
    fills: [poly([[18, 15], [21, 18], [18, 21], [15, 18]]), circle(0, 0, 2), circle(36, 0, 2), circle(0, 36, 2), circle(36, 36, 2)],
  },
  {
    name: 'Suzani rosette', region: 'Uzbekistan and Tajikistan', w: 44, h: 44, angles: [0, 45],
    lines: [circle(22, 22, 14), circle(22, 22, 9), ...Array.from({ length: 8 }, (_, k) => {
      const a = (k * Math.PI) / 4;
      return `M${r1(22 + 9 * Math.cos(a))} ${r1(22 + 9 * Math.sin(a))} L${r1(22 + 14 * Math.cos(a))} ${r1(22 + 14 * Math.sin(a))}`;
    })],
    fills: [circle(22, 22, 3.5), circle(0, 0, 3), circle(44, 0, 3), circle(0, 44, 3), circle(44, 44, 3)],
  },
  {
    name: 'Ikat diamond', region: 'Central Asia', w: 36, h: 36, angles: [0, 90],
    lines: [poly([[18, 2], [22, 2], [22, 6], [26, 6], [26, 10], [30, 10], [30, 14], [34, 14], [34, 22], [30, 22], [30, 26], [26, 26], [26, 30], [22, 30], [22, 34], [14, 34], [14, 30], [10, 30], [10, 26], [6, 26], [6, 22], [2, 22], [2, 14], [6, 14], [6, 10], [10, 10], [10, 6], [14, 6], [14, 2]])],
    fills: [poly([[18, 11], [25, 18], [18, 25], [11, 18]])],
  },
];

const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 2166136261);

/** The pattern for one session: a family plus scale, angle and how much is filled. */
export function patternFor(seed) {
  const h = hash(seed);
  const family = FAMILIES[h % FAMILIES.length];
  return {
    family,
    scale: [0.75, 1, 1.3][(h >>> 4) % 3],
    angle: family.angles[(h >>> 7) % family.angles.length],   // only turns the geometry allows
    solid: ((h >>> 10) & 1) === 1,      // fills the inner shapes for a denser print
    id: `pat-${h.toString(36)}`,
  };
}
