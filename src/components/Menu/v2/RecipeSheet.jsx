// Ficha de receta: ver (con raciones ajustables), editar, crear y borrar.
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdAdd, MdArrowDownward, MdArrowUpward, MdClose, MdStar, MdStarBorder } from "react-icons/md";
import ModalFrame from "../../Modal/ModalFrame";
import { createRecipe, deleteRecipe, getRecipe, setRecipeFavorite, updateRecipe } from "../../../api/menuV2";
import { UNIT_OPTIONS, describeAmount, formatDay, isLikelyPantry, parseQuantityInput } from "../menuUtils";
import { Stepper } from "./shared";
import { errorMessage, menuKeys } from "./keys";

const DIFFICULTIES = ["Fácil", "Media", "Difícil"];

const newKey = () => crypto.randomUUID?.() || String(Math.random());
const emptyIngredient = () => ({ key: newKey(), name: "", quantity: "", unit: "G", pantry: false, item_id: null, pantryTouched: false });
const emptyStep = (text = "") => ({ key: newKey(), text });

const toForm = (recipe) => ({
  name: recipe?.name || "",
  servings: recipe?.servings || 4,
  prep_minutes: recipe?.prep_minutes ?? "",
  difficulty: recipe?.difficulty || "",
  tags: (recipe?.tags || []).join(", "),
  steps: recipe?.steps?.length ? recipe.steps.map((text) => emptyStep(text)) : [emptyStep()],
  notes: recipe?.notes || "",
  source: recipe?.source || "",
  favorite: Boolean(recipe?.favorite),
  ingredients: recipe?.ingredients?.length
    ? recipe.ingredients.map((ingredient) => ({
        key: ingredient.id || crypto.randomUUID?.() || String(Math.random()),
        id: ingredient.id,
        name: ingredient.name,
        quantity: ingredient.quantity === null || ingredient.quantity === undefined ? "" : String(ingredient.quantity).replace(".", ","),
        unit: ingredient.unit || "UD",
        pantry: Boolean(ingredient.pantry),
        item_id: ingredient.item_id || null,
        originalName: ingredient.name,
        pantryTouched: true,
      }))
    : [emptyIngredient()],
});

function RecipeForm({ form, setForm, disabled }) {
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const setIngredient = (key, patch) => setForm((current) => ({
    ...current,
    ingredients: current.ingredients.map((ingredient) => {
      if (ingredient.key !== key) return ingredient;
      const next = { ...ingredient, ...patch };
      // Si cambia el nombre, deja de estar ligado al producto anterior.
      if (patch.name !== undefined && next.originalName && patch.name.trim() !== next.originalName) next.item_id = null;
      if (patch.name !== undefined && !next.pantryTouched) next.pantry = isLikelyPantry(patch.name);
      return next;
    }),
  }));
  const remove = (key) => setForm((current) => ({ ...current, ingredients: current.ingredients.filter((ingredient) => ingredient.key !== key) }));
  const add = () => setForm((current) => ({ ...current, ingredients: [...current.ingredients, emptyIngredient()] }));

  // Pasos: uno por casilla, en orden. El nuevo paso recibe el foco.
  const focusStep = useRef(null);
  const setStep = (key, text) => setForm((current) => ({ ...current, steps: current.steps.map((step) => (step.key === key ? { ...step, text } : step)) }));
  const addStep = () => {
    const step = emptyStep();
    focusStep.current = step.key;
    setForm((current) => ({ ...current, steps: [...current.steps, step] }));
  };
  const removeStep = (key) => setForm((current) => ({ ...current, steps: current.steps.filter((step) => step.key !== key) }));
  const moveStep = (index, delta) => setForm((current) => {
    const steps = [...current.steps];
    const [step] = steps.splice(index, 1);
    steps.splice(index + delta, 0, step);
    return { ...current, steps };
  });

  return (
    <fieldset disabled={disabled} className="mn-sheet" style={{ border: 0, padding: 0, margin: 0 }}>
      <label className="mn-field">Nombre
        <input value={form.name} onChange={set("name")} maxLength={120} placeholder="Ej.: Lentejas con verduras" required />
      </label>
      <div className="mn-row">
        <div className="mn-field">Raciones
          <Stepper value={Number(form.servings) || 1} min={1} max={100} label="Raciones de la receta" onChange={(value) => setForm((current) => ({ ...current, servings: value }))} />
        </div>
        <label className="mn-field">Minutos
          <input type="number" inputMode="numeric" min={0} max={6000} value={form.prep_minutes} onChange={set("prep_minutes")} placeholder="45" />
        </label>
        <label className="mn-field">Dificultad
          <select value={form.difficulty} onChange={set("difficulty")}>
            <option value="">Sin indicar</option>
            {DIFFICULTIES.map((value) => <option key={value} value={value}>{value}</option>)}
            {form.difficulty && !DIFFICULTIES.includes(form.difficulty) && <option value={form.difficulty}>{form.difficulty}</option>}
          </select>
        </label>
      </div>

      <div className="mn-section">
        <span className="mn-label">Ingredientes (para {form.servings} {Number(form.servings) === 1 ? "ración" : "raciones"})</span>
        <div className="mn-ing-list">
          {form.ingredients.map((ingredient, index) => {
            const label = ingredient.name || `ingrediente ${index + 1}`;
            return (
              <div className="mn-ing-edit" key={ingredient.key}>
                <div className="mn-ing-top">
                  <input type="text" aria-label={`Ingrediente ${index + 1}`} value={ingredient.name} onChange={(event) => setIngredient(ingredient.key, { name: event.target.value })} placeholder="Ingrediente" maxLength={120} />
                  <button type="button" className="mn-icon" onClick={() => remove(ingredient.key)} aria-label={`Quitar ${label}`}><MdClose /></button>
                </div>
                <div className="mn-ing-bottom">
                  <input type="text" aria-label={`Cantidad de ${label}`} value={ingredient.unit === "AL_GUSTO" ? "" : ingredient.quantity} disabled={ingredient.unit === "AL_GUSTO"} inputMode="decimal" onChange={(event) => setIngredient(ingredient.key, { quantity: event.target.value })} placeholder="Cant." />
                  <select aria-label={`Unidad de ${label}`} value={ingredient.unit} onChange={(event) => setIngredient(ingredient.key, { unit: event.target.value })}>
                    {UNIT_OPTIONS.map((unit) => <option key={unit.value} value={unit.value}>{unit.label}</option>)}
                  </select>
                  <label className="mn-pantry" title="Lo que suele haber en casa (sal, aceite…): en la compra sale sin marcar">
                    <input type="checkbox" checked={ingredient.pantry} onChange={(event) => setIngredient(ingredient.key, { pantry: event.target.checked, pantryTouched: true })} />
                    Despensa
                  </label>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mn-help">«Despensa»: cosas que suele haber en casa (sal, aceite…). En la compra salen sin marcar.</p>
        <button type="button" className="mn-dashed" onClick={add}><MdAdd aria-hidden="true" /> Añadir ingrediente</button>
      </div>

      <div className="mn-section">
        <span className="mn-label">Pasos</span>
        <ol className="mn-step-list">
          {form.steps.map((step, index) => (
            <li className="mn-step-edit" key={step.key}>
              <span className="mn-step-number" aria-hidden="true">{index + 1}</span>
              <textarea
                ref={(element) => { if (element && step.key === focusStep.current) { element.focus(); focusStep.current = null; } }}
                aria-label={`Paso ${index + 1}`}
                value={step.text}
                rows={2}
                maxLength={1000}
                placeholder={index === 0 ? "Ej.: Sofríe la cebolla picada." : "Siguiente paso"}
                onChange={(event) => setStep(step.key, event.target.value)}
              />
              <div className="mn-step-tools">
                <button type="button" className="mn-icon" aria-label={`Subir el paso ${index + 1}`} disabled={index === 0} onClick={() => moveStep(index, -1)}><MdArrowUpward /></button>
                <button type="button" className="mn-icon" aria-label={`Bajar el paso ${index + 1}`} disabled={index === form.steps.length - 1} onClick={() => moveStep(index, 1)}><MdArrowDownward /></button>
                <button type="button" className="mn-icon" aria-label={`Quitar el paso ${index + 1}`} onClick={() => removeStep(step.key)}><MdClose /></button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="mn-dashed" onClick={addStep}><MdAdd aria-hidden="true" /> {form.steps.length ? `Añadir paso ${form.steps.length + 1}` : "Añadir el primer paso"}</button>
      </div>

      <label className="mn-field">Etiquetas (separadas por comas)
        <input value={form.tags} onChange={set("tags")} placeholder="Táper, Congelable, Rápida" />
      </label>
      <label className="mn-field">Notas
        <textarea value={form.notes} onChange={set("notes")} rows={3} maxLength={2000} />
      </label>
      <label className="mn-field">De dónde sale (opcional)
        <input value={form.source} onChange={set("source")} maxLength={300} placeholder="Libro, web, la abuela…" />
      </label>
    </fieldset>
  );
}

// Convierte el formulario al cuerpo que espera el servidor. Devuelve { error } si algo no es válido.
const formToPayload = (form) => {
  if (!form.name.trim()) return { error: "La receta necesita un nombre" };
  const ingredients = [];
  for (const ingredient of form.ingredients) {
    if (!ingredient.name.trim()) continue;
    const quantity = ingredient.unit === "AL_GUSTO" ? null : parseQuantityInput(ingredient.quantity);
    if (Number.isNaN(quantity) || (quantity !== null && quantity <= 0)) return { error: `Revisa la cantidad de «${ingredient.name.trim()}»` };
    ingredients.push({
      id: ingredient.id,
      name: ingredient.name.trim(),
      quantity,
      unit: quantity === null && ingredient.unit !== "AL_GUSTO" ? "AL_GUSTO" : ingredient.unit,
      pantry: ingredient.pantry,
      item_id: ingredient.item_id || null,
    });
  }
  return {
    payload: {
      name: form.name.trim(),
      servings: Number(form.servings) || 4,
      prep_minutes: form.prep_minutes === "" ? null : Number(form.prep_minutes),
      difficulty: form.difficulty || null,
      tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
      steps: form.steps.map((step) => step.text.trim()).filter(Boolean),
      notes: form.notes.trim() || null,
      source: form.source.trim() || null,
      favorite: form.favorite,
      ingredients,
    },
  };
};

// dishContext (opcional): la receta se abre desde un plato del menú y se
// muestra con las raciones de ese día ({ servings, label, detail, onEditDish }).
export default function RecipeSheet({ homeId, recipeId, startEditing = false, dishContext = null, isOnline, onClose, onCreated, onPlan, onShop }) {
  const queryClient = useQueryClient();
  const isNew = !recipeId;
  const [editing, setEditing] = useState(isNew || startEditing);
  const [form, setForm] = useState(() => (isNew ? toForm(null) : null));
  const [servings, setServings] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const recipeQuery = useQuery({
    queryKey: menuKeys.recipe(recipeId),
    queryFn: () => getRecipe(recipeId),
    enabled: Boolean(recipeId),
  });
  const recipe = recipeQuery.data?.recipe;
  const history = recipeQuery.data?.history;
  if (recipe && editing && !form) setForm(toForm(recipe));
  const shownServings = servings ?? dishContext?.servings ?? recipe?.servings ?? 1;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
    if (recipeId) queryClient.invalidateQueries({ queryKey: menuKeys.recipe(recipeId) });
  };
  const saveMutation = useMutation({
    mutationFn: (payload) => (isNew ? createRecipe(homeId, payload) : updateRecipe(recipeId, payload)),
    onSuccess: (response) => {
      toast.success(isNew ? "Receta guardada en el recetario" : "Receta actualizada");
      invalidate();
      if (isNew) { onCreated?.(response.recipe); return; }
      queryClient.setQueryData(menuKeys.recipe(recipeId), (current) => (current ? { ...current, recipe: response.recipe } : current));
      setEditing(false);
      setForm(null);
      setServings(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const favoriteMutation = useMutation({
    mutationFn: (favorite) => setRecipeFavorite(recipeId, favorite),
    onSuccess: invalidate,
    onError: (error) => toast.error(errorMessage(error)),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteRecipe(recipeId),
    onSuccess: () => { toast.success("Receta borrada"); invalidate(); onClose(); },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const busy = saveMutation.isPending || deleteMutation.isPending;

  const save = () => {
    if (!isOnline) { toast.error("Guardar recetas necesita conexión a internet"); return; }
    const { payload, error } = formToPayload(form);
    if (error) { toast.error(error); return; }
    saveMutation.mutate(payload);
  };

  if (editing && form) {
    const footer = (
      <div className="mn-sheet-actions">
        <div className="mn-actions-main">
          <button type="button" className="mn-secondary" onClick={() => (isNew ? onClose() : (setEditing(false), setForm(null)))} disabled={busy}>Cancelar</button>
          <button type="button" className="mn-primary" onClick={save} disabled={busy || !isOnline}>{saveMutation.isPending ? "Guardando…" : "Guardar"}</button>
        </div>
      </div>
    );
    return (
      <ModalFrame title={isNew ? "Nueva receta" : "Editar receta"} onClose={onClose} busy={busy} width="640px" footer={footer}>
        {!isNew && <p className="mn-help" style={{ marginBottom: 14 }}>Los platos de días pasados conservan la versión anterior. Los de hoy en adelante usarán la nueva.</p>}
        <RecipeForm form={form} setForm={setForm} disabled={busy} />
      </ModalFrame>
    );
  }

  if (!recipe) {
    return (
      <ModalFrame
        title="Receta"
        onClose={onClose}
        width="640px"
        footer={dishContext ? <div className="mn-sheet-actions"><div className="mn-actions-main"><button type="button" className="mn-primary" onClick={dishContext.onEditDish}>Editar plato</button></div></div> : undefined}
      >
        <p className="mn-help">{recipeQuery.isError ? errorMessage(recipeQuery.error, "No se ha podido cargar la receta.") : "Cargando receta…"}</p>
      </ModalFrame>
    );
  }

  const factor = shownServings / recipe.servings;
  const toBuy = recipe.ingredients.filter((ingredient) => !ingredient.pantry);
  const pantry = recipe.ingredients.filter((ingredient) => ingredient.pantry);
  const editRecipe = () => { setForm(toForm(recipe)); setEditing(true); };
  const footer = dishContext ? (
    <div className="mn-sheet-actions">
      <button type="button" className="mn-secondary" onClick={editRecipe} disabled={!isOnline}>Editar receta</button>
      <div className="mn-actions-main">
        <button type="button" className="mn-primary" onClick={dishContext.onEditDish}>Editar plato</button>
      </div>
    </div>
  ) : confirmDelete ? (
    <div className="mn-sheet-actions">
      <span className="mn-actions-note">Se borra del recetario. Los platos que la usaban conservan una copia.</span>
      <div className="mn-actions-main">
        <button type="button" className="mn-secondary" onClick={() => setConfirmDelete(false)} disabled={busy}>No</button>
        <button type="button" className="mn-primary notapp-modal-danger-button" onClick={() => deleteMutation.mutate()} disabled={busy || !isOnline}>Borrar</button>
      </div>
    </div>
  ) : (
    <div className="mn-sheet-actions">
      <button type="button" className="mn-danger" onClick={() => setConfirmDelete(true)} disabled={busy}>Borrar</button>
      <button type="button" className="mn-secondary" onClick={editRecipe} disabled={!isOnline}>Editar</button>
      <div className="mn-actions-main">
        {onShop && <button type="button" className="mn-secondary" onClick={() => onShop(recipe, shownServings)} disabled={!isOnline}>A la compra</button>}
        {onPlan && <button type="button" className="mn-primary" onClick={() => onPlan(recipe)} disabled={!isOnline}>Planificar</button>}
      </div>
    </div>
  );

  const ingredientRow = (ingredient) => (
    <div className="mn-ingredient" key={ingredient.id}>
      <span>
        <b>{ingredient.name}</b>
        {ingredient.pantry
          ? <small className="is-pantry">De despensa</small>
          : ingredient.item ? <small>En tu catálogo: {ingredient.item.name}</small> : null}
      </span>
      <strong>{describeAmount(ingredient.quantity, ingredient.unit, factor)}</strong>
    </div>
  );

  return (
    <ModalFrame title={recipe.name} onClose={onClose} busy={busy} width="640px" footer={footer}>
      <div className="mn-sheet">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="mn-secondary" aria-pressed={recipe.favorite} onClick={() => favoriteMutation.mutate(!recipe.favorite)} disabled={!isOnline || favoriteMutation.isPending} style={{ minHeight: 40 }}>
            {recipe.favorite ? <MdStar style={{ color: "#d97706" }} aria-hidden="true" /> : <MdStarBorder aria-hidden="true" />}
            {recipe.favorite ? "Favorita" : "Marcar favorita"}
          </button>
          {recipe.prep_minutes ? <span className="mn-tag">{recipe.prep_minutes} min</span> : null}
          {recipe.difficulty && <span className="mn-tag">{recipe.difficulty}</span>}
          {recipe.tags?.map((tag) => <span className="mn-tag" key={tag}>{tag}</span>)}
        </div>

        {dishContext && (
          <div className="mn-dish-context">
            <strong>{dishContext.label}</strong>
            <span>{dishContext.detail} · cantidades para {dishContext.servings} {dishContext.servings === 1 ? "ración" : "raciones"}</span>
          </div>
        )}
        <div className="mn-stepper-row">
          <span>Raciones<small>La receta original es para {recipe.servings}</small></span>
          <Stepper value={shownServings} onChange={setServings} min={1} max={200} label="Raciones" />
        </div>

        <section className="mn-section">
          <h3>Ingredientes</h3>
          {recipe.ingredients.length === 0 && <p className="mn-help">Esta receta no tiene ingredientes.</p>}
          <div className="mn-ingredients">{toBuy.map(ingredientRow)}</div>
          {pantry.length > 0 && <div className="mn-ingredients" aria-label="De despensa">{pantry.map(ingredientRow)}</div>}
        </section>

        {recipe.steps?.length > 0 && (
          <section className="mn-section">
            <h3>Preparación</h3>
            <ol className="mn-steps">{recipe.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
          </section>
        )}
        {recipe.notes && <section className="mn-section"><h3>Notas</h3><p className="mn-help" style={{ whiteSpace: "pre-line", fontSize: 14 }}>{recipe.notes}</p></section>}
        <p className="mn-help">
          {history?.times_planned
            ? `Planificada ${history.times_planned} ${history.times_planned === 1 ? "vez" : "veces"}${history.last_dates?.[0] ? ` · la última, el ${formatDay(history.last_dates[0], { day: "numeric", month: "long", year: "numeric" })}` : ""}.`
            : "Todavía no se ha planificado."}
          {recipe.source ? ` Fuente: ${recipe.source}.` : ""}
        </p>
      </div>
    </ModalFrame>
  );
}
