import { rosette } from '../guilloche.js';

// Engraved ornaments shared by tickets, programme cards and the seat map.

/** Double rule with diamond corners, drawn inside its parent (which needs position: relative). */
export function Frame() {
  return <div className="frame" aria-hidden="true"><i /><i /><i /><i /></div>;
}

/** Guilloché rosette (spirograph line-work). Colour comes from CSS. */
export function Rosette({ variant = 0, className = '' }) {
  return (
    <svg className={`rosette ${className}`} viewBox="-125 -125 250 250" aria-hidden="true" focusable="false">
      {rosette(variant).map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

/** A first letter set as an illuminated initial. The full text stays readable as one word. */
export function Initial({ text }) {
  const [first, ...rest] = text;
  return <><span className="initial" aria-hidden="true">{first}</span><span aria-hidden="true">{rest.join('')}</span><span className="sr-only">{text}</span></>;
}

/** A thin rule with a diamond in the middle. */
export function Rule({ className = '' }) {
  return <div className={`rule ${className}`} aria-hidden="true" />;
}

// Line drawings traced from Persian carpets (Herati, Mina Khani, Islimi). Each is one repeat of the pattern,
// so it tiles without seams. They live in public/patterns and were drawn by a script, not copied from photos.
const BASE = `${import.meta.env.BASE_URL}patterns/`;
const TILES = [
  { file: 'herati.svg', w: 132, h: 172 },
  { file: 'herati.svg', w: 86, h: 112 },
  { file: 'mina-khani.svg', w: 102, h: 102 },
  { file: 'islimi.svg', w: 236, h: 168 },
];

function hash(text, salt) {
  let h = 2166136261 ^ salt;
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Same seed, same pattern and the same crop of it, so every session keeps its own swatch. */
export function patternFor(seed) {
  const t = TILES[hash(seed, 1) % TILES.length];
  return { ...t, x: hash(seed, 2) % t.w, y: hash(seed, 3) % t.h };
}

/** A swatch of the session's own carpet pattern. Decorative, so hidden from screen readers. */
export function PatternSwatch({ seed, className = '' }) {
  const p = patternFor(seed);
  const style = {
    backgroundImage: `url(${BASE}${p.file})`,
    backgroundSize: `${p.w}px ${p.h}px`,
    backgroundPosition: `-${p.x}px -${p.y}px`,
  };
  return <div className={`swatch ${className}`} style={style} aria-hidden="true" />;
}

/** One of the single carpet pieces (medallion, corner, palmette) as a decorative image. */
export function Carpet({ name, className = '' }) {
  return <img className={`carpet ${className}`} src={`${BASE}${name}.svg`} alt="" aria-hidden="true" decoding="async" loading="lazy" />;
}
