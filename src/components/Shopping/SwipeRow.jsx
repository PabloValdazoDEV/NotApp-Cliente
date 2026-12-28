import { useEffect, useRef, useState } from "react";

const ACTION_WIDTH = 84;

// Fila que se desliza a la izquierda para mostrar acciones (como en iOS).
// Las mismas acciones existen también en otro sitio de la pantalla, así que
// deslizar es un atajo y no la única forma de llegar a ellas.
export default function SwipeRow({ actions = [], children, className = "", disabled = false }) {
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const start = useRef(null);
  const rowRef = useRef(null);
  const width = actions.length * ACTION_WIDTH;

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!rowRef.current?.contains(event.target)) {
        setOpen(false);
        setOffset(0);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const onPointerDown = (event) => {
    if (disabled || !actions.length || event.button !== 0) return;
    start.current = { x: event.clientX, y: event.clientY, base: open ? -width : 0, moved: false };
  };
  const onPointerMove = (event) => {
    const current = start.current;
    if (!current) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { start.current = null; return; }
      if (Math.abs(dx) < 10) return;
      current.moved = true;
      setDragging(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    setOffset(Math.max(-width - 30, Math.min(0, current.base + dx)));
  };
  const onPointerUp = () => {
    const current = start.current;
    start.current = null;
    if (!current?.moved) return;
    setDragging(false);
    const shouldOpen = offset < -width / 2;
    setOpen(shouldOpen);
    setOffset(shouldOpen ? -width : 0);
    // Tras arrastrar no se abre lo que hay debajo del dedo.
    const stop = (event) => { event.stopPropagation(); event.preventDefault(); };
    window.addEventListener("click", stop, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 80);
  };
  const run = (action) => {
    setOpen(false);
    setOffset(0);
    action.onClick();
  };

  return (
    <div ref={rowRef} className={`rd-swipe ${className}`.trim()}>
      {actions.length > 0 && (
        <div className="rd-swipe-actions" style={{ width }} aria-hidden={!open}>
          {actions.map((action) => (
            <button key={action.label} type="button" className={action.className} tabIndex={open ? 0 : -1} disabled={action.disabled} onClick={() => run(action)}>
              {action.icon}
              <span>{action.label}</span>
            </button>
          ))}
        </div>
      )}
      <div
        className={`rd-swipe-content${dragging ? " is-dragging" : ""}`}
        style={offset ? { transform: `translateX(${offset}px)` } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {children}
      </div>
    </div>
  );
}
