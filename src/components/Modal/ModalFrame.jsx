import { Children, cloneElement, isValidElement, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { IoMdClose } from "react-icons/io";
import "./ModalLook.css";

const modalStack = [];
let originalBodyOverflow = "";
const focusableSelector = 'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

function legacyPanel(child, busy) {
  if (!isValidElement(child)) return child;
  return cloneElement(child, {
    className: `${child.props.className || ""} notapp-modal-panel notapp-modal-legacy`,
    children: Children.map(child.props.children, (section) => {
      if (!isValidElement(section)) return section;
      const classes = section.props.className || "";
      let extra = "";
      if (classes.includes("border-b")) extra = " notapp-modal-header";
      else if (classes.includes("overflow-y-auto")) extra = " notapp-modal-body";
      else if (classes.includes("border-t")) extra = " notapp-modal-footer";
      return extra ? cloneElement(section, {
        className: classes + extra,
        children: extra.includes("header") || extra.includes("footer") ? Children.map(section.props.children, (control) => {
          if (!isValidElement(control) || !control.props.onClick) return control;
          return cloneElement(control, { disabled: busy || control.props.disabled });
        }) : section.props.children,
      }) : section;
    }),
  });
}

/** Shared presentation only: the form and its API remain owned by each caller. */
export default function ModalFrame({
  title,
  onClose,
  children,
  footer,
  className = "",
  busy = false,
  mode = "content",
  closeOnBackdrop = false,
  width,
  // Hoja con «Cancelar · Título · Acción» arriba en vez de la X.
  // action: { label, form?, onClick?, disabled?, busyLabel? }
  sheet = false,
  cancelLabel = "Cancelar",
  action,
  // "expand": en el móvil abre a media altura y se estira al tirar hacia arriba
  // o al hacer scroll en el contenido.
  detent,
}) {
  const layerRef = useRef(null);
  const instanceRef = useRef({});
  const optionsRef = useRef({ onClose, busy });
  const titleId = useId();
  useEffect(() => {
    optionsRef.current = { onClose, busy };
  }, [onClose, busy]);

  useEffect(() => {
    const instance = instanceRef.current;
    const previousFocus = document.activeElement;
    if (modalStack.length === 0) {
      originalBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    modalStack.push(instance);
    const layer = layerRef.current;
    const frame = requestAnimationFrame(() => layer?.focus({ preventScroll: true }));

    const onKeyDown = (event) => {
      if (modalStack.at(-1) !== instance) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (!optionsRef.current.busy) optionsRef.current.onClose?.();
      }
      if (event.key !== "Tab") return;
      const controls = Array.from(layer.querySelectorAll(focusableSelector)).filter(
        (element) => element.getClientRects().length > 0 && element.tabIndex >= 0
      );
      if (!controls.length) {
        event.preventDefault();
        layer.focus();
        return;
      }
      const first = controls[0];
      const last = controls.at(-1);
      if (!layer.contains(document.activeElement) || document.activeElement === layer) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown, true);
      const index = modalStack.indexOf(instance);
      if (index >= 0) modalStack.splice(index, 1);
      if (modalStack.length === 0) document.body.style.overflow = originalBodyOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  // En el móvil la ventana es una hoja: se cierra arrastrándola hacia abajo,
  // desde arriba o desde el contenido cuando ya está arriba del todo.
  useEffect(() => {
    const layer = layerRef.current;
    const panel = layer?.querySelector(".notapp-modal-panel");
    if (!panel) return undefined;
    const media = window.matchMedia("(max-width: 640px)");
    const expandable = panel.classList.contains("rd-detent");
    const body = panel.querySelector(".notapp-modal-body");
    const expand = () => panel.classList.remove("is-half");
    const onBodyScroll = () => { if (expandable && body.scrollTop > 6) expand(); };
    if (expandable && body) body.addEventListener("scroll", onBodyScroll, { passive: true });
    let drag = null;
    const reset = () => {
      panel.style.transition = "transform .25s cubic-bezier(.2, .8, .2, 1)";
      panel.style.transform = "";
      layer.style.backgroundColor = "";
      drag = null;
    };
    const onStart = (event) => {
      if (!media.matches || event.touches.length !== 1 || optionsRef.current.busy || !optionsRef.current.onClose) return;
      if (event.target.closest("input, textarea, select, [contenteditable='true'], .rd-swipe, .rd-chips")) return;
      const body = event.target.closest(".notapp-modal-body");
      if (body && body.scrollTop > 0) return;
      drag = { y: event.touches[0].clientY, x: event.touches[0].clientX, time: Date.now(), body, moving: false, dy: 0 };
    };
    const onMove = (event) => {
      if (!drag) return;
      const dy = event.touches[0].clientY - drag.y;
      const dx = event.touches[0].clientX - drag.x;
      if (!drag.moving) {
        if (expandable && panel.classList.contains("is-half") && dy < -10 && Math.abs(dy) > Math.abs(dx)) { expand(); drag = null; return; }
        if (dy < -4 || Math.abs(dx) > Math.max(10, Math.abs(dy))) { drag = null; return; }
        if (dy < 8) return;
        if (drag.body && drag.body.scrollTop > 0) { drag = null; return; }
        drag.moving = true;
        panel.style.transition = "none";
      }
      event.preventDefault();
      drag.dy = Math.max(0, dy);
      panel.style.transform = `translateY(${drag.dy}px)`;
      const fade = Math.max(0, 1 - drag.dy / (panel.offsetHeight || 1));
      layer.style.backgroundColor = `rgba(23, 35, 60, ${(0.42 * fade).toFixed(3)})`;
    };
    const onEnd = () => {
      if (!drag?.moving) { drag = null; return; }
      const speed = drag.dy / Math.max(1, Date.now() - drag.time);
      const far = drag.dy > Math.min(150, panel.offsetHeight * 0.3) || (speed > 0.5 && drag.dy > 40);
      // Estirada a toda la pantalla: el primer gesto hacia abajo la devuelve a media altura.
      if (far && expandable && !panel.classList.contains("is-half")) {
        panel.classList.add("is-half");
        reset();
        return;
      }
      if (far) {
        panel.style.transition = "transform .22s ease-in";
        panel.style.transform = "translateY(105%)";
        layer.style.backgroundColor = "rgba(23, 35, 60, 0)";
        drag = null;
        window.setTimeout(() => optionsRef.current.onClose?.(), 200);
      } else reset();
    };
    panel.addEventListener("touchstart", onStart, { passive: true });
    panel.addEventListener("touchmove", onMove, { passive: false });
    panel.addEventListener("touchend", onEnd);
    panel.addEventListener("touchcancel", reset);
    return () => {
      if (expandable && body) body.removeEventListener("scroll", onBodyScroll);
      panel.removeEventListener("touchstart", onStart);
      panel.removeEventListener("touchmove", onMove);
      panel.removeEventListener("touchend", onEnd);
      panel.removeEventListener("touchcancel", reset);
    };
  }, []);

  return createPortal(
    <div
      ref={layerRef}
      className={`notapp-modal-layer ${className}`.trim()}
      role="dialog"
      aria-modal="true"
      aria-label={mode === "legacy" && typeof title === "string" ? title : undefined}
      aria-labelledby={mode === "content" ? titleId : undefined}
      aria-busy={busy || undefined}
      tabIndex={-1}
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget && !busy) onClose?.();
      }}
    >
      {mode === "legacy" ? legacyPanel(Children.only(children), busy) : (
        <div className={`notapp-modal-panel${sheet ? " rd-sheet-panel" : ""}${detent === "expand" ? " rd-detent is-half" : ""}`} style={width ? { maxWidth: width } : undefined}>
          {sheet ? (
            <header className="notapp-modal-header rd-sheet-head">
              <button type="button" className="rd-sheet-cancel" onClick={onClose} disabled={busy}>{cancelLabel}</button>
              <h2 id={titleId}>{title}</h2>
              {action ? (
                <button type={action.form ? "submit" : "button"} form={action.form} className="rd-sheet-action" onClick={action.onClick} disabled={busy || action.disabled}>
                  {busy && action.busyLabel ? action.busyLabel : action.label}
                </button>
              ) : <span aria-hidden="true" />}
            </header>
          ) : (
            <header className="notapp-modal-header">
              <div>
                <h2 id={titleId}>{title}</h2>
              </div>
              <button type="button" className="notapp-modal-close" onClick={onClose} disabled={busy} aria-label="Cerrar ventana">
                <IoMdClose aria-hidden="true" />
              </button>
            </header>
          )}
          <div className="notapp-modal-body">{children}</div>
          {footer && <footer className="notapp-modal-footer">{footer}</footer>}
        </div>
      )}
    </div>,
    document.body
  );
}
