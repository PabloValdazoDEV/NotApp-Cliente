import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiX } from "react-icons/fi";

// Foto a pantalla completa. Se cierra tocando fuera, con la X, con Escape
// o deslizando hacia abajo.
export default function PhotoViewer({ src, alt = "", onClose }) {
  const [offset, setOffset] = useState(0);
  const start = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    const onKey = (event) => { if (event.key === "Escape") onClose?.(); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const onTouchStart = (event) => { start.current = event.touches[0].clientY; };
  const onTouchMove = (event) => {
    if (start.current === null) return;
    setOffset(Math.max(0, event.touches[0].clientY - start.current));
  };
  const onTouchEnd = () => {
    if (offset > 110) onClose?.();
    else setOffset(0);
    start.current = null;
  };

  return createPortal(
    <div className="rd-viewer" role="dialog" aria-modal="true" aria-label={alt || "Foto"} onClick={onClose} style={{ "--rd-viewer-fade": Math.max(0.35, 1 - offset / 400) }}>
      <button ref={closeRef} type="button" className="rd-viewer-close" aria-label="Cerrar la foto" onClick={(event) => { event.stopPropagation(); onClose?.(); }}><FiX aria-hidden="true" /></button>
      <img src={src} alt={alt} onClick={(event) => event.stopPropagation()} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} style={{ transform: offset ? `translateY(${offset}px) scale(${1 - offset / 2000})` : undefined, transition: offset ? "none" : undefined }} />
    </div>,
    document.body
  );
}
