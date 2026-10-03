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
        <div className="notapp-modal-panel" style={width ? { maxWidth: width } : undefined}>
          <header className="notapp-modal-header">
            <div>
              <span className="notapp-modal-eyebrow">NOTAPP</span>
              <h2 id={titleId}>{title}</h2>
            </div>
            <button type="button" className="notapp-modal-close" onClick={onClose} disabled={busy} aria-label="Cerrar ventana">
              <IoMdClose aria-hidden="true" />
            </button>
          </header>
          <div className="notapp-modal-body">{children}</div>
          {footer && <footer className="notapp-modal-footer">{footer}</footer>}
        </div>
      )}
    </div>,
    document.body
  );
}
