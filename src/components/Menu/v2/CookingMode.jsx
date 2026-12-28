// Modo cocina: ingredientes que se van tachando y pasos de uno en uno.
// El progreso se guarda en el dispositivo para poder salir y volver.
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { FiCheck, FiChevronLeft, FiChevronRight, FiX } from "react-icons/fi";
import { describeAmount } from "../menuUtils";

const storageKey = (recipeId) => `notapp:cooking:${recipeId}`;
const readProgress = (recipeId) => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(recipeId)) || "null");
    // Un progreso de hace más de 12 horas ya no sirve.
    if (saved && Date.now() - saved.at < 12 * 3600 * 1000) return saved;
  } catch { /* sin almacenamiento */ }
  return null;
};

export default function CookingMode({ recipe, factor = 1, servings, onClose }) {
  const saved = useMemo(() => readProgress(recipe.id), [recipe.id]);
  const steps = recipe.steps || [];
  const [tab, setTab] = useState(saved?.tab || (recipe.ingredients.length ? "ingredients" : "steps"));
  const [checked, setChecked] = useState(() => new Set(saved?.checked || []));
  const [step, setStep] = useState(Math.min(saved?.step || 0, Math.max(steps.length - 1, 0)));
  const [doneSteps, setDoneSteps] = useState(() => new Set(saved?.doneSteps || []));

  useEffect(() => {
    try { localStorage.setItem(storageKey(recipe.id), JSON.stringify({ tab, checked: [...checked], step, doneSteps: [...doneSteps], at: Date.now() })); } catch { /* sin almacenamiento */ }
  }, [recipe.id, tab, checked, step, doneSteps]);

  // La pantalla no se apaga mientras cocinas (si el móvil lo permite).
  useEffect(() => {
    let lock = null;
    let cancelled = false;
    navigator.wakeLock?.request("screen").then((value) => { if (cancelled) value.release(); else lock = value; }).catch(() => {});
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { cancelled = true; lock?.release?.(); document.body.style.overflow = original; document.removeEventListener("keydown", onKey); };
  }, [onClose]);

  const toggle = (id) => setChecked((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const goTo = (index) => setStep(Math.max(0, Math.min(steps.length - 1, index)));
  const next = () => {
    setDoneSteps((current) => new Set(current).add(step));
    if (step < steps.length - 1) goTo(step + 1);
  };
  const finish = () => {
    try { localStorage.removeItem(storageKey(recipe.id)); } catch { /* sin almacenamiento */ }
    onClose();
  };
  const allStepsDone = steps.length > 0 && doneSteps.size >= steps.length;
  const ingredientsReady = recipe.ingredients.length > 0 && checked.size === recipe.ingredients.length;

  return createPortal(
    <div className="rd-cook" role="dialog" aria-modal="true" aria-label={`Cocinando ${recipe.name}`}>
      <header className="rd-cook-head">
        <button type="button" className="rd-icon-btn" onClick={onClose} aria-label="Salir del modo cocina"><FiX aria-hidden="true" /></button>
        <div><b>{recipe.name}</b><small>Para {servings} {servings === 1 ? "ración" : "raciones"}</small></div>
        <button type="button" className="rd-text-btn" onClick={finish}>Terminar</button>
      </header>
      <div className="rd-seg rd-cook-tabs" role="group" aria-label="Qué ver">
        <button type="button" aria-pressed={tab === "ingredients"} onClick={() => setTab("ingredients")}>Ingredientes · {checked.size}/{recipe.ingredients.length}</button>
        <button type="button" aria-pressed={tab === "steps"} onClick={() => setTab("steps")} disabled={!steps.length}>Pasos · {steps.length ? `${Math.min(step + 1, steps.length)}/${steps.length}` : "0"}</button>
      </div>

      {tab === "ingredients" ? (
        <div className="rd-cook-body">
          <p className="rd-sub">Toca cada ingrediente cuando lo tengas preparado.</p>
          <div className="rd-group" style={{ "--rd-indent": "54px" }}>
            {recipe.ingredients.map((ingredient) => {
              const isChecked = checked.has(ingredient.id);
              return (
                <button type="button" key={ingredient.id} className={`rd-row rd-cook-ingredient${isChecked ? " is-checked" : ""}`} aria-pressed={isChecked} onClick={() => toggle(ingredient.id)}>
                  <span className="rd-check">{isChecked && <FiCheck aria-hidden="true" />}</span>
                  <span className="rd-row-text"><b>{ingredient.name}</b>{ingredient.pantry && <small>De despensa</small>}</span>
                  <strong>{describeAmount(ingredient.quantity, ingredient.unit, factor)}</strong>
                </button>
              );
            })}
          </div>
          {recipe.utensils?.length > 0 && <p className="rd-sub">Necesitas: {recipe.utensils.join(", ")}.</p>}
          {steps.length > 0 && <button type="button" className={`rd-btn ${ingredientsReady ? "fill" : "tint"} rd-cook-cta`} onClick={() => setTab("steps")}>{ingredientsReady ? "Todo listo: ir a los pasos" : "Ir a los pasos"}<FiChevronRight aria-hidden="true" /></button>}
        </div>
      ) : (
        <div className="rd-cook-body">
          <article className="rd-cook-step" aria-live="polite">
            <span className="rd-cook-step-n">Paso {step + 1} de {steps.length}</span>
            <p>{steps[step]}</p>
          </article>
          <div className="rd-cook-nav">
            <button type="button" className="rd-btn gray" disabled={step === 0} onClick={() => goTo(step - 1)}><FiChevronLeft aria-hidden="true" />Anterior</button>
            {step < steps.length - 1
              ? <button type="button" className="rd-btn fill wide" onClick={next}>Hecho, siguiente<FiChevronRight aria-hidden="true" /></button>
              : <button type="button" className="rd-btn fill wide" onClick={() => { setDoneSteps((current) => new Set(current).add(step)); finish(); }}><FiCheck aria-hidden="true" />{allStepsDone ? "Terminar" : "Hecho, terminar"}</button>}
          </div>
          <h2 className="rd-group-title">Todos los pasos</h2>
          <ol className="rd-group rd-cook-list">
            {steps.map((text, index) => (
              <li key={index}>
                <button type="button" className={`rd-row${index === step ? " is-current" : ""}${doneSteps.has(index) ? " is-done" : ""}`} onClick={() => goTo(index)} aria-current={index === step ? "step" : undefined}>
                  <span className="rd-step-dot">{doneSteps.has(index) ? <FiCheck aria-hidden="true" /> : index + 1}</span>
                  <span className="rd-row-text"><small>{text}</small></span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>,
    document.body
  );
}
