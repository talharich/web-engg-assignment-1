import { rosette } from '../guilloche.js';
import { patternFor } from '../patterns.js';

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

/** A swatch of the session's own pattern (see patterns.js). Decorative, so hidden from screen readers. */
export function PatternSwatch({ seed, className = '' }) {
  const p = patternFor(seed);
  const { family: f } = p;
  return (
    <svg className={`swatch${p.solid ? ' solid' : ''} ${className}`} aria-hidden="true" focusable="false" preserveAspectRatio="none">
      <title>{`${f.name}, ${f.region}`}</title>
      <defs>
        <pattern id={p.id} width={f.w} height={f.h} patternUnits="userSpaceOnUse" patternTransform={`rotate(${p.angle}) scale(${p.scale})`}>
          {f.lines.map((d, i) => <path key={`l${i}`} className="sw-line" d={d} />)}
          {f.fills.map((d, i) => <path key={`f${i}`} className="sw-fill" d={d} />)}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${p.id})`} />
    </svg>
  );
}
