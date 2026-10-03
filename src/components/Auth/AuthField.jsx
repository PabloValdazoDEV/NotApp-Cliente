import { Children, cloneElement, isValidElement } from "react";

export default function AuthField({ label, id, error, children, className = "" }) {
  const errorId = `${id}-error`;
  return (
    <div className={`notapp-auth-field ${className}`.trim()}>
      <label htmlFor={id}>{label}</label>
      {Children.map(children, (child) => isValidElement(child) ? cloneElement(child, {
        id,
        "aria-invalid": Boolean(error) || undefined,
        "aria-describedby": error ? errorId : child.props["aria-describedby"],
      }) : child)}
      {error && <p className="notapp-auth-error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
