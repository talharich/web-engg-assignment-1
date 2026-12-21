// Guilloché patterns, the engraved line-work on banknotes and old tickets, drawn as SVG paths.
// A rosette is a hypotrochoid (a spirograph curve); a band is a set of phase-shifted sine waves.

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const cache = new Map();

/** One closed spirograph curve. R = fixed circle, r = rolling circle, d = pen distance. */
function hypotrochoid(R, r, d, steps) {
  const loops = r / gcd(R, r);
  const k = (R - r) / r;
  let p = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 2 * Math.PI * loops;
    const x = (R - r) * Math.cos(t) + d * Math.cos(k * t);
    const y = (R - r) * Math.sin(t) - d * Math.sin(k * t);
    p += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${p}Z`;
}

/** Several nested curves that together read as an engraved rosette. Centred on 0,0; about 120 units radius. */
export function rosette(variant = 0) {
  const key = `r${variant}`;
  if (!cache.has(key)) {
    const sets = [
      [[90, 24, 52], [90, 24, 40], [90, 24, 28], [60, 21, 18]],
      [[96, 36, 56], [96, 36, 44], [72, 27, 30], [48, 18, 14]],
    ][variant % 2];
    cache.set(key, sets.map(([R, r, d]) => hypotrochoid(R, r, d, 1500)));
  }
  return cache.get(key);
}

/** A woven band of sine waves, width x height, for the bottom of a ticket. */
export function waveBand(width = 600, height = 36, lines = 7) {
  const key = `w${width}-${height}-${lines}`;
  if (!cache.has(key)) {
    const paths = [];
    for (let l = 0; l < lines; l++) {
      for (const dir of [1, -1]) {
        let p = '';
        for (let x = 0; x <= width; x += 3) {
          const y = height / 2 + Math.sin((x / width) * Math.PI * 14 + dir * l * 0.45) * (height / 2 - 2) * (0.35 + l / (lines * 1.6));
          p += `${x ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
        }
        paths.push(p);
      }
    }
    cache.set(key, paths);
  }
  return cache.get(key);
}
