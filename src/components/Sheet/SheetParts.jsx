import { useEffect, useRef, useState } from "react";
import { FiCamera, FiImage, FiSearch, FiTrash2 } from "react-icons/fi";

// Piezas de las ventanas tipo hoja: grupos de filas con su nombre a la
// izquierda, interruptores y el selector de foto con su menú.

export function SheetGroup({ title, hint, children, className = "" }) {
  return (
    <section className={`rd-sg ${className}`.trim()}>
      {title && <h3 className="rd-sg-title">{title}</h3>}
      <div className="rd-sg-box">{children}</div>
      {hint && <p className="rd-sg-hint">{hint}</p>}
    </section>
  );
}

export function SheetRow({ label, htmlFor, error, children, className = "" }) {
  return (
    <div className={`rd-sr ${error ? "has-error" : ""} ${className}`.trim()}>
      {label && (htmlFor ? <label className="rd-sr-label" htmlFor={htmlFor}>{label}</label> : <span className="rd-sr-label">{label}</span>)}
      <div className="rd-sr-value">{children}</div>
    </div>
  );
}

export function SheetToggle({ title, text, checked, onChange, disabled, id }) {
  return (
    <label className="rd-sr rd-sr-toggle" htmlFor={id}>
      <span className="rd-sr-text"><b>{title}</b>{text && <small>{text}</small>}</span>
      <input id={id} type="checkbox" role="switch" className="rd-switch" checked={Boolean(checked)} disabled={disabled} onChange={(event) => onChange?.(event.target.checked)} />
    </label>
  );
}

/**
 * Foto con un único botón «Cambiar foto» que abre: hacer foto, galería,
 * buscar en internet (si se pasa onSearch) y quitar foto (si hay una).
 * Usa los mismos campos de archivo que ImageSourceInputs (react-hook-form).
 */
export function PhotoPicker({
  id,
  register,
  setValue,
  name = "file",
  imageUrl,
  onRemove,
  onSearch,
  variant = "hero",
  fallback,
  label = "foto",
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const fileInput = register(name);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (!boxRef.current?.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === "Escape") { event.stopPropagation(); setOpen(false); } };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const pick = (source) => {
    setOpen(false);
    document.getElementById(`${id}-${source}`)?.click();
  };

  return (
    <div ref={boxRef} className={`rd-pp is-${variant}`}>
      <button type="button" className="rd-pp-img" onClick={() => setOpen((value) => !value)} aria-label={imageUrl ? `Cambiar ${label}` : `Añadir ${label}`}>
        {imageUrl ? <img src={imageUrl} alt="" /> : fallback}
      </button>
      <button type="button" className="rd-pp-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {imageUrl ? "Cambiar foto" : "Añadir foto"}
      </button>
      {open && (
        <div className="rd-pp-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => pick("camera")}>Hacer foto<FiCamera aria-hidden="true" /></button>
          <button type="button" role="menuitem" onClick={() => pick("gallery")}>Elegir de la galería<FiImage aria-hidden="true" /></button>
          {onSearch && <button type="button" role="menuitem" onClick={() => { setOpen(false); onSearch(); }}>Buscar en internet<FiSearch aria-hidden="true" /></button>}
          {imageUrl && onRemove && <button type="button" role="menuitem" className="is-danger" onClick={() => { setOpen(false); onRemove(); }}>Quitar foto<FiTrash2 aria-hidden="true" /></button>}
        </div>
      )}
      <input id={`${id}-gallery`} type="file" accept="image/*" className="hidden" tabIndex={-1} {...fileInput} />
      <input id={`${id}-camera`} type="file" accept="image/*" capture="environment" className="hidden" tabIndex={-1} onChange={(event) => setValue(name, event.target.files, { shouldDirty: true, shouldValidate: true })} />
    </div>
  );
}
