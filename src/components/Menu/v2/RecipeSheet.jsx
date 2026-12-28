// Ficha de receta: ver (con raciones ajustables), editar, crear y borrar.
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdRestaurant, MdAdd, MdCallSplit, MdChevronRight, MdClose, MdContentCopy, MdDragIndicator, MdHistory, MdPlaylistAdd, MdShare, MdStar, MdStarBorder, MdSwapHoriz } from "react-icons/md";
import { FaWhatsapp } from "react-icons/fa";
import ModalFrame from "../../Modal/ModalFrame";
import { createRecipe, deleteRecipe, getRecipe, setRecipeFavorite, updateRecipe } from "../../../api/menuV2";
import { UNIT_OPTIONS, describeAmount, formatDay, isLikelyPantry, parseQuantityInput, sourceUrl } from "../menuUtils";
import { Stepper } from "./shared";
import { recipeToImportText, recipeToWhatsApp, whatsAppUrl } from "./recipeText";
import CookingMode from "./CookingMode";
import { CreateVariantSheet, DishSnapshotSheet, RecipeHistorySheet, ReplaceRecipeSheet } from "./RecipeTools";
import { copyTextToClipboard } from "../../../utils/clipboard";
import { errorMessage, menuKeys } from "./keys";

const DIFFICULTIES = ["Fácil", "Media", "Difícil"];

const newKey = () => crypto.randomUUID?.() || String(Math.random());
const emptyIngredient = () => ({ key: newKey(), name: "", quantity: "", unit: "G", pantry: false, item_id: null, pantryTouched: false });
const emptyStep = (text = "") => ({ key: newKey(), text });


const toForm = (recipe) => ({
  name: recipe?.name || "",
  isVariant: Boolean(recipe?.variant_of_id),
  variant_label: recipe?.variant_label || "",
  servings: recipe?.servings || 4,
  prep_minutes: recipe?.prep_minutes ?? "",
  difficulty: recipe?.difficulty || "",
  tags: (recipe?.tags || []).join(", "),
  utensils: (recipe?.utensils || []).join(", "),
  steps: recipe?.steps?.length ? recipe.steps.map((text) => emptyStep(text)) : [emptyStep()],
  notes: recipe?.notes || "",
  source: sourceUrl(recipe?.source) || "",
  // Procedencias antiguas que no son una web (p. ej. «La abuela»): no se
  // muestran, pero tampoco se borran al guardar.
  originalSource: recipe?.source || "",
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
  const moveStepTo = (from, to) => setForm((current) => {
    if (from === to || from < 0 || to < 0) return current;
    const steps = [...current.steps];
    const [step] = steps.splice(from, 1);
    steps.splice(to, 0, step);
    return { ...current, steps };
  });
  const insertStepAfter = (index) => {
    const step = emptyStep();
    focusStep.current = step.key;
    setForm((current) => {
      const steps = [...current.steps];
      steps.splice(index + 1, 0, step);
      return { ...current, steps };
    });
  };
  // Arrastrar con el ratón desde el asa; en el móvil se usa el número.
  const [dragKey, setDragKey] = useState(null);
  const [overKey, setOverKey] = useState(null);
  const endDrag = () => { setDragKey(null); setOverKey(null); };
  const dropOn = (targetKey) => {
    const from = form.steps.findIndex((step) => step.key === dragKey);
    const to = form.steps.findIndex((step) => step.key === targetKey);
    moveStepTo(from, to);
    endDrag();
  };

  return (
    <fieldset disabled={disabled} className="mn-sheet" style={{ border: 0, padding: 0, margin: 0 }}>
      <label className="mn-field">Nombre
        <input value={form.name} onChange={set("name")} maxLength={120} placeholder="Ej.: Lentejas con verduras" required />
      </label>
      {form.isVariant && (
        <label className="mn-field">Nombre corto de la variante
          <input value={form.variant_label} onChange={set("variant_label")} maxLength={40} placeholder="Con ñoquis" />
          <span className="mn-help" style={{ fontWeight: 400 }}>Es el que sale en los botones para cambiar de variante.</span>
        </label>
      )}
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
        {form.steps.length > 1 && <p className="mn-help">Para cambiar un paso de sitio, toca su número y elige la posición<span className="mn-hover-only">{" "}o arrástralo desde <MdDragIndicator aria-hidden="true" style={{ verticalAlign: "-3px" }} /></span>.</p>}
        <ol className="mn-step-list">
          {form.steps.map((step, index) => (
            <li
              className={`mn-step-edit${dragKey === step.key ? " is-dragging" : ""}${overKey === step.key && dragKey !== step.key ? " is-over" : ""}`}
              key={step.key}
              draggable={dragKey === step.key}
              onDragStart={(event) => {
                // Solo se arrastra el paso entero desde su asa (no el texto seleccionado),
                // con un tipo propio para que no se pegue en ningún campo de texto.
                if (event.target !== event.currentTarget) return;
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("application/x-notapp-step", step.key);
              }}
              onDragOver={(event) => { if (!dragKey) return; event.preventDefault(); if (overKey !== step.key) setOverKey(step.key); }}
              onDrop={(event) => { if (!dragKey) return; event.preventDefault(); dropOn(step.key); }}
              onDragEnd={endDrag}
            >
              <div className="mn-step-side">
                <select
                  className="mn-step-number"
                  aria-label={`Posición del paso ${index + 1}`}
                  value={index}
                  disabled={form.steps.length < 2}
                  onChange={(event) => moveStepTo(index, Number(event.target.value))}
                >
                  {form.steps.map((_, position) => <option key={position} value={position}>{position + 1}</option>)}
                </select>
                {form.steps.length > 1 && (
                  <button type="button" className="mn-step-handle" tabIndex={-1} aria-hidden="true" title="Arrastra para mover" onPointerDown={() => setDragKey(step.key)} onPointerUp={() => { if (!overKey) setDragKey(null); }}>
                    <MdDragIndicator />
                  </button>
                )}
              </div>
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
                <button type="button" className="mn-icon" aria-label={`Añadir un paso debajo del ${index + 1}`} title="Añadir paso debajo" onClick={() => insertStepAfter(index)}><MdPlaylistAdd /></button>
                <button type="button" className="mn-icon" aria-label={`Quitar el paso ${index + 1}`} onClick={() => removeStep(step.key)}><MdClose /></button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="mn-dashed" onClick={addStep}><MdAdd aria-hidden="true" /> {form.steps.length ? `Añadir paso ${form.steps.length + 1}` : "Añadir el primer paso"}</button>
      </div>

      <label className="mn-field">Utensilios recomendados (separados por comas)
        <input value={form.utensils} onChange={set("utensils")} placeholder="Olla, sartén, batidora" />
      </label>
      <label className="mn-field">Etiquetas (separadas por comas)
        <input value={form.tags} onChange={set("tags")} placeholder="Táper, Congelable, Rápida" />
      </label>
      <label className="mn-field">Notas
        <textarea value={form.notes} onChange={set("notes")} rows={3} maxLength={2000} />
      </label>
      <label className="mn-field">Web de la receta (opcional)
        <input type="url" inputMode="url" value={form.source} onChange={set("source")} maxLength={300} placeholder="https://…" />
      </label>
    </fieldset>
  );
}

// Convierte el formulario al cuerpo que espera el servidor. Devuelve { error } si algo no es válido.
const formToPayload = (form) => {
  if (!form.name.trim()) return { error: "La receta necesita un nombre" };
  if (form.isVariant && !form.variant_label.trim()) return { error: "La variante necesita un nombre corto (por ejemplo, «Con ñoquis»)" };
  if (form.source.trim() && !sourceUrl(form.source)) return { error: "La web de la receta debe ser un enlace (https://…)" };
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
      utensils: form.utensils.split(",").map((item) => item.trim()).filter(Boolean),
      steps: form.steps.map((step) => step.text.trim()).filter(Boolean),
      notes: form.notes.trim() || null,
      source: form.source.trim()
        ? sourceUrl(form.source)
        : form.originalSource && !sourceUrl(form.originalSource) ? form.originalSource : null,
      favorite: form.favorite,
      ingredients,
      ...(form.isVariant ? { variant_label: form.variant_label.trim() } : {}),
    },
  };
};

// dishContext (opcional): la receta se abre desde un plato del menú y se
// muestra con las raciones de ese día ({ servings, label, detail, onEditDish }).
export default function RecipeSheet({ homeId, recipeId, startEditing = false, dishContext = null, isOnline, onClose, onCreated, onPlan, onShop, onUseVariantInDish }) {
  const queryClient = useQueryClient();
  const isNew = !recipeId;
  // Receta que se está viendo: empieza en la pedida y cambia al tocar otra variante.
  const [activeId, setActiveId] = useState(recipeId);
  const [panel, setPanel] = useState(null);
  const [newVariant, setNewVariant] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [historyStart, setHistoryStart] = useState(null);
  // Aviso de novedad (una sola vez por dispositivo).
  const [showTip, setShowTip] = useState(() => {
    try { return localStorage.getItem("notapp.recipeToolsTip") !== "seen"; } catch { return false; }
  });
  const dismissTip = () => {
    setShowTip(false);
    try { localStorage.setItem("notapp.recipeToolsTip", "seen"); } catch { /* sin almacenamiento: se volverá a mostrar */ }
  };
  const [editing, setEditing] = useState(isNew || startEditing);
  const [form, setForm] = useState(() => (isNew ? toForm(null) : null));
  const [servings, setServings] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const recipeQuery = useQuery({
    queryKey: menuKeys.recipe(activeId),
    queryFn: () => getRecipe(activeId),
    enabled: Boolean(activeId),
  });
  const recipe = recipeQuery.data?.recipe;
  const history = recipeQuery.data?.history;
  if (recipe && editing && !form) setForm(toForm(recipe));
  const shownServings = servings ?? dishContext?.servings ?? recipe?.servings ?? 1;
  const [cooking, setCooking] = useState(false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
    if (activeId) queryClient.invalidateQueries({ queryKey: menuKeys.recipe(activeId) });
    queryClient.invalidateQueries({ queryKey: ["menuV2Recipe"] });
    queryClient.invalidateQueries({ queryKey: ["menuV2", "recipeVersions"] });
  };
  const saveMutation = useMutation({
    mutationFn: (payload) => (isNew ? createRecipe(homeId, payload) : updateRecipe(activeId, payload)),
    onSuccess: (response) => {
      toast.success(isNew
        ? "Receta guardada en el recetario"
        : response.version ? `Receta actualizada. La versión anterior queda en el historial.` : "Receta guardada");
      invalidate();
      if (isNew) { onCreated?.(response.recipe); return; }
      queryClient.setQueryData(menuKeys.recipe(activeId), (current) => (current ? { ...current, recipe: response.recipe } : current));
      setEditing(false);
      setForm(null);
      setServings(null);
      setNewVariant(false);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const favoriteMutation = useMutation({
    mutationFn: (favorite) => setRecipeFavorite(activeId, favorite),
    onSuccess: invalidate,
    onError: (error) => toast.error(errorMessage(error)),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteRecipe(activeId),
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
    const footer = !isNew && confirmDelete ? (
      <div className="mn-sheet-actions">
        <span className="mn-actions-note">
          ¿Borrar la receta? Los platos que la usaban conservan una copia.
          {!recipe?.variant_of_id && recipeQuery.data?.variants?.length > 1 && " Sus variantes se conservan."}
        </span>
        <div className="mn-actions-main">
          <button type="button" className="mn-secondary" onClick={() => setConfirmDelete(false)} disabled={busy}>No</button>
          <button type="button" className="mn-primary notapp-modal-danger-button" onClick={() => deleteMutation.mutate()} disabled={busy || !isOnline}>{deleteMutation.isPending ? "Borrando…" : "Borrar"}</button>
        </div>
      </div>
    ) : (
      <div className="mn-sheet-actions">
        {!isNew && <button type="button" className="mn-danger" onClick={() => setConfirmDelete(true)} disabled={busy || !isOnline}>Borrar receta</button>}
        <div className="mn-actions-main">
          <button type="button" className="mn-secondary" onClick={() => (isNew ? onClose() : (setEditing(false), setForm(null), setNewVariant(false)))} disabled={busy}>{newVariant ? "Ahora no" : "Cancelar"}</button>
          <button type="button" className="mn-primary" onClick={save} disabled={busy || !isOnline}>{saveMutation.isPending ? "Guardando…" : "Guardar"}</button>
        </div>
      </div>
    );
    return (
      <ModalFrame title={isNew ? "Nueva receta" : `Cambiar la receta: ${recipe?.name || form.name}`} onClose={onClose} busy={busy} width="640px" footer={footer}>
        {newVariant && (
          <p className="mn-recipe-scope is-new-variant">
            <strong>Variante creada.</strong> Es una copia: cambia ahora lo que sea distinto (por ejemplo, quita las patatas y añade ñoquis) y guarda.
          </p>
        )}
        {!isNew && !newVariant && (
          <p className="mn-recipe-scope">
            <strong>Cambia la receta para todos los días.</strong> Los días pasados no cambian.
            {dishContext && " ¿Solo este día? Cancela y usa «Cambiar este plato»."}
          </p>
        )}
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
  const variants = recipeQuery.data?.variants || [];
  const versionsInfo = recipeQuery.data?.versions;
  const rootName = variants.find((variant) => variant.is_original)?.name || recipe.name;
  const activeLabel = variants.find((variant) => variant.id === activeId)?.label || recipe.name;
  const viewingOtherVariant = Boolean(dishContext) && activeId !== recipeId;
  const switchVariant = (id) => { setActiveId(id); setServings(null); setConfirmDelete(false); };
  const copyForChatGpt = async () => {
    try {
      await copyTextToClipboard(recipeToImportText(recipe, shownServings));
      toast.success("Receta copiada. Pégala en tu IA; si la cambia, puedes volver a importarla.");
    } catch {
      toast.error("No se ha podido copiar la receta");
    }
  };
  const sendWhatsApp = () => {
    window.open(whatsAppUrl(recipeToWhatsApp(recipe, shownServings)), "_blank", "noopener,noreferrer");
  };
  const toBuy = recipe.ingredients.filter((ingredient) => !ingredient.pantry);
  const pantry = recipe.ingredients.filter((ingredient) => ingredient.pantry);
  const editRecipe = () => { setForm(toForm(recipe)); setEditing(true); };
  const footer = dishContext ? (
    <div className="mn-actions-split">
      <button type="button" className="mn-secondary" onClick={editRecipe} disabled={!isOnline}>
        <span>Cambiar la receta</span>
        <small>Para todos los días</small>
      </button>
      <button type="button" className="mn-primary" onClick={dishContext.onEditDish}>
        <span>Cambiar este plato</span>
        <small>Solo este día</small>
      </button>
    </div>
  ) : (
    <div className={`mn-sheet-actions${onShop || onPlan ? " is-row" : ""}`}>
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
    <>
    <ModalFrame title={recipe.name} onClose={onClose} busy={busy} width="640px" footer={footer}>
      <div className="mn-sheet">
        {variants.length > 1 && (
          <div className="mn-variant-switch">
            <span className="mn-label">Variantes</span>
            <div className="mn-chips" role="group" aria-label="Variantes de la receta">
              {variants.map((variant) => (
                <button type="button" key={variant.id} className="mn-chip" aria-pressed={variant.id === activeId} onClick={() => switchVariant(variant.id)}>
                  {variant.label}{dishContext && variant.id === recipeId ? " · en el plato" : ""}
                </button>
              ))}
            </div>
          </div>
        )}
        {viewingOtherVariant && (
          <div className="mn-banner">
            <span>Estás viendo «{activeLabel}». Este plato usa otra variante.</span>
            <div className="mn-export-actions">
              <button type="button" className="mn-secondary" onClick={() => switchVariant(recipeId)}>Ver la del plato</button>
              {onUseVariantInDish && <button type="button" className="mn-primary" onClick={() => onUseVariantInDish(activeId)} disabled={!isOnline}>Usar esta en el plato</button>}
            </div>
          </div>
        )}
        {dishContext?.usedOldVersion && activeId === recipeId && (
          <div className="mn-banner">
            <span>Este día se cocinó con una versión anterior de la receta{dishContext.version ? ` (la ${dishContext.version})` : ""}. Abajo ves la receta actual.</span>
            <div className="mn-export-actions">
              <button type="button" className="mn-secondary" onClick={() => setPanel("snapshot")}>Ver la receta de ese día</button>
            </div>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="mn-secondary" aria-pressed={recipe.favorite} onClick={() => favoriteMutation.mutate(!recipe.favorite)} disabled={!isOnline || favoriteMutation.isPending} style={{ minHeight: 40 }}>
            {recipe.favorite ? <MdStar style={{ color: "#d97706" }} aria-hidden="true" /> : <MdStarBorder aria-hidden="true" />}
            {recipe.favorite ? "Favorita" : "Marcar favorita"}
          </button>
          <button type="button" className="mn-secondary" aria-expanded={shareOpen} onClick={() => setShareOpen((open) => !open)} style={{ minHeight: 40 }}>
            <MdShare aria-hidden="true" /> Compartir
          </button>
          {recipe.prep_minutes ? <span className="mn-tag">{recipe.prep_minutes} min</span> : null}
          {recipe.difficulty && <span className="mn-tag">{recipe.difficulty}</span>}
          {recipe.tags?.map((tag) => <span className="mn-tag" key={tag}>{tag}</span>)}
        </div>

        {shareOpen && (
          <div className="mn-share-panel">
            <div className="mn-export-row" role="group" aria-label="Compartir la receta">
              <button type="button" className="mn-secondary" onClick={copyForChatGpt}><MdContentCopy aria-hidden="true" /> Copiar para tu IA</button>
              <button type="button" className="mn-secondary mn-whatsapp" onClick={sendWhatsApp}><FaWhatsapp aria-hidden="true" /> Enviar por WhatsApp</button>
            </div>
            <p className="mn-help">Con las cantidades para {shownServings} {shownServings === 1 ? "ración" : "raciones"}.</p>
          </div>
        )}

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
        {(recipe.steps?.length > 0 || recipe.ingredients.length > 0) && (
          <button type="button" className="rd-btn fill rd-cook-start" onClick={() => setCooking(true)}>
            <MdRestaurant aria-hidden="true" />Empezar a cocinar
          </button>
        )}

        <section className="mn-section">
          <h3>Ingredientes</h3>
          {recipe.ingredients.length === 0 && <p className="mn-help">Esta receta no tiene ingredientes.</p>}
          <div className="mn-ingredients">{toBuy.map(ingredientRow)}</div>
          {pantry.length > 0 && <div className="mn-ingredients" aria-label="De despensa">{pantry.map(ingredientRow)}</div>}
        </section>

        {recipe.utensils?.length > 0 && (
          <section className="mn-section">
            <h3>Utensilios</h3>
            <div className="mn-tags">{recipe.utensils.map((item) => <span className="mn-tag" key={item}>{item}</span>)}</div>
          </section>
        )}

        {recipe.steps?.length > 0 && (
          <section className="mn-section">
            <h3>Preparación</h3>
            <ol className="mn-steps">{recipe.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
          </section>
        )}
        {recipe.notes && <section className="mn-section"><h3>Notas</h3><p className="mn-help" style={{ whiteSpace: "pre-line", fontSize: 14 }}>{recipe.notes}</p></section>}
        <section className="mn-section">
          <h3>Más opciones</h3>
          {showTip && (
            <div className="mn-tip" role="note">
              <span><strong>Novedad:</strong> reemplaza con texto, mira el historial o crea variantes.</span>
              <button type="button" className="mn-link" onClick={dismissTip}>Entendido</button>
            </div>
          )}
          <div className="mn-tools">
            <button type="button" className="mn-tool" onClick={() => setPanel("replace")} disabled={!isOnline}>
              <MdSwapHoriz aria-hidden="true" />
              <span><b>Reemplazar con texto</b><small>Pega lo que te dé tu IA</small></span>
              <MdChevronRight aria-hidden="true" />
            </button>
            <button type="button" className="mn-tool" onClick={() => setPanel("history")}>
              <MdHistory aria-hidden="true" />
              <span>
                <b>Historial de cambios</b>
                <small>{versionsInfo?.current
                  ? `Versión ${versionsInfo.current} · ${new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" }).format(new Date(versionsInfo.changed_at))}`
                  : "Aún sin cambios"}</small>
              </span>
              <MdChevronRight aria-hidden="true" />
            </button>
            <button type="button" className="mn-tool" onClick={() => setPanel("variant")} disabled={!isOnline}>
              <MdCallSplit aria-hidden="true" />
              <span><b>Crear una variante</b><small>Por ejemplo, con ñoquis</small></span>
              <MdChevronRight aria-hidden="true" />
            </button>
          </div>
        </section>

        <p className="mn-help">
          {history?.times_planned
            ? `Planificada ${history.times_planned} ${history.times_planned === 1 ? "vez" : "veces"}${history.last_dates?.[0] ? ` · la última, el ${formatDay(history.last_dates[0], { day: "numeric", month: "long", year: "numeric" })}` : ""}.`
            : "Todavía no se ha planificado."}
        </p>
        {sourceUrl(recipe.source) && (
          <p className="mn-help">
            <a className="mn-source-link" href={sourceUrl(recipe.source)} target="_blank" rel="noopener noreferrer">Ver la receta original</a>
          </p>
        )}
      </div>
    </ModalFrame>
    {panel === "replace" && (
      <ReplaceRecipeSheet homeId={homeId} recipe={recipe} isOnline={isOnline} onClose={() => setPanel(null)} onDone={() => setPanel(null)} />
    )}
    {panel === "history" && (
      <RecipeHistorySheet recipe={recipe} isOnline={isOnline} initialVersionId={historyStart} onClose={() => { setPanel(null); setHistoryStart(null); }} />
    )}
    {cooking && <CookingMode recipe={recipe} factor={factor} servings={shownServings} onClose={() => setCooking(false)} />}
    {panel === "snapshot" && dishContext?.dishId && (
      <DishSnapshotSheet
        dishId={dishContext.dishId}
        onClose={() => setPanel(null)}
        onOpenVersion={(versionId) => { setHistoryStart(versionId); setPanel("history"); }}
      />
    )}
    {panel === "variant" && (
      <CreateVariantSheet
        homeId={homeId}
        recipe={recipe}
        rootName={rootName}
        isOnline={isOnline}
        onClose={() => setPanel(null)}
        onCreated={(created) => {
          setPanel(null);
          queryClient.setQueryData(menuKeys.recipe(created.id), { success: true, recipe: created, variants: [], versions: {}, history: { times_planned: 0, last_dates: [] } });
          queryClient.invalidateQueries({ queryKey: ["menuV2Recipe"] });
          setActiveId(created.id);
          setServings(null);
          setForm(toForm(created));
          setNewVariant(true);
          setEditing(true);
        }}
      />
    )}
    </>
  );
}
