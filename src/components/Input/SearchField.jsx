import { FiSearch, FiX } from "react-icons/fi";

// Buscador con la ✕ dentro (sin botón «Borrar» al lado).
export default function SearchField({ value, onChange, onClear, placeholder = "Buscar", id, label, className = "" }) {
  const clear = onClear || (() => onChange(""));
  return (
    <div className={`rd-search ${className}`.trim()}>
      <FiSearch aria-hidden="true" />
      <input
        type="search"
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label || placeholder}
        enterKeyHint="search"
        autoComplete="off"
      />
      {value ? (
        <button type="button" onClick={clear} aria-label="Borrar búsqueda">
          <FiX aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
