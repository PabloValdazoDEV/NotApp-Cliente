// Piezas pequeñas compartidas por las pantallas del menú v2.
import { initials, personColors } from "../menuUtils";

export function Avatar({ person, size }) {
  const style = { ...personColors(person.key || person.id), ...(size ? { width: size, height: size } : {}) };
  return (
    <span className="mn-avatar" style={style} aria-hidden="true">
      {initials(person.fullName || person.name)}
    </span>
  );
}

// Avatares de un plato: personas asignadas, invitados o "Todos".
export function DishAvatars({ dish, peopleByKey, max = 3 }) {
  const keys = [
    ...(dish.user_ids || []).map((id) => `u:${id}`),
    ...(dish.diner_ids || []).map((id) => `d:${id}`),
  ].filter((key) => peopleByKey.has(key));
  const names = keys.map((key) => peopleByKey.get(key).fullName);
  const label = keys.length
    ? `Para ${names.join(", ")}${dish.guests ? ` y ${dish.guests} ${dish.guests === 1 ? "persona extra" : "personas extra"}` : ""}`
    : dish.guests
      ? `${dish.guests} ${dish.guests === 1 ? "persona extra" : "personas extra"}`
      : "Para todo el hogar";

  return (
    <span className="mn-avatars" role="img" aria-label={label} title={label}>
      {keys.length === 0 && !dish.guests && <span className="mn-avatar is-all">Todos</span>}
      {keys.slice(0, max).map((key) => <Avatar key={key} person={peopleByKey.get(key)} />)}
      {keys.length > max && <span className="mn-avatar is-guests">+{keys.length - max}</span>}
      {dish.guests > 0 && <span className="mn-avatar is-guests">+{dish.guests}</span>}
    </span>
  );
}

export function Stepper({ value, onChange, min = 0, max = 50, label, small = false, disabled = false }) {
  return (
    <div className={`mn-stepper${small ? " is-small" : ""}`} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={disabled || value <= min} aria-label={`Quitar uno: ${label}`}>−</button>
      <strong aria-live="polite">{value}</strong>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={disabled || value >= max} aria-label={`Añadir uno: ${label}`}>+</button>
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled = false }) {
  return (
    <button type="button" role="switch" className="mn-switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} disabled={disabled}>
      <span><i /></span>
    </button>
  );
}
