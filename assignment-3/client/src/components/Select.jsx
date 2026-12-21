import { useEffect, useRef, useState } from 'react';

/**
 * Themed, keyboard-accessible dropdown (the Assignment 1 design as a React component).
 * options: [{ value, label }]. Arrow keys, Home/End, Enter/Space and Escape work.
 */
export default function Select({ id, label, value, onChange, options, invalid, describedBy, disabled, className = '' }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const selected = options.findIndex((o) => String(o.value) === String(value));
  const current = options[selected];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const openList = () => { setActive(selected < 0 ? 0 : selected); setOpen(true); };
  const choose = (i) => { if (options[i]) onChange(options[i].value); setOpen(false); };

  function onKeyDown(e) {
    if (e.key === 'Escape' || e.key === 'Tab') return setOpen(false);
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      if (!open) return openList();
      const last = options.length - 1;
      setActive((a) => (e.key === 'Home' ? 0 : e.key === 'End' ? last
        : Math.min(last, Math.max(0, a + (e.key === 'ArrowDown' ? 1 : -1)))));
    }
    if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      choose(active);
    }
    return undefined;
  }

  return (
    <div ref={wrapRef} className={`dd${open ? ' open' : ''}${invalid ? ' bad' : ''} ${className}`}>
      <button
        type="button" id={id} className="dd-btn" role="combobox" disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`}
        aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
        aria-label={label ? `${label}: ${current?.label ?? ''}` : undefined}
        aria-invalid={invalid || undefined} aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : openList())} onKeyDown={onKeyDown}
      >
        <span>{current?.label ?? ''}</span>
      </button>
      {open && (
        <ul className="dd-list" role="listbox" id={`${id}-list`} ref={listRef}>
          {options.map((o, i) => (
            <li
              key={o.value} id={`${id}-opt-${i}`} role="option" aria-selected={i === selected}
              className={`${i === selected ? 'sel' : ''}${i === active ? ' active' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); choose(i); }}
            >
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
