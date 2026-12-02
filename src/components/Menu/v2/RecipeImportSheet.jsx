// Importar recetas pegadas (por ejemplo, desde ChatGPT).
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdContentCopy } from "react-icons/md";
import ModalFrame from "../../Modal/ModalFrame";
import { importRecipes, previewRecipeImport } from "../../../api/menuV2";
import { copyTextToClipboard } from "../../../utils/clipboard";
import { describeAmount } from "../menuUtils";
import { errorMessage } from "./keys";
import { RECIPE_FORMAT, buildRecipePrompt } from "./recipeText";
import { ChangeList } from "./RecipeTools";

const MATCH_LABEL = { found: "En tu catálogo", similar: "Parecido en tu catálogo", new: "Producto nuevo" };

export default function RecipeImportSheet({ homeId, isOnline, limits, onClose }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [chosen, setChosen] = useState(new Set());
  // Si ya existe una receta con el mismo nombre: reemplazarla (por defecto) o guardar otra.
  const [modes, setModes] = useState({});
  const [showPrompt, setShowPrompt] = useState(false);

  const previewMutation = useMutation({
    mutationFn: () => previewRecipeImport(homeId, text),
    onSuccess: (response) => {
      setPreview({ text, recipes: response.recipes });
      setChosen(new Set(response.recipes.map((recipe, index) => (recipe.errors?.length ? null : index)).filter((index) => index !== null)));
      setModes(Object.fromEntries(response.recipes.map((recipe, index) => [index, recipe.existing ? "replace" : "new"])));
    },
    onError: (error) => { setPreview(null); toast.error(errorMessage(error)); },
  });
  const importMutation = useMutation({
    mutationFn: (recipes) => importRecipes(homeId, recipes),
    onSuccess: (response) => {
      const parts = [];
      if (response.recipes.length) parts.push(`${response.recipes.length} ${response.recipes.length === 1 ? "receta nueva" : "recetas nuevas"}`);
      if (response.replaced?.length) parts.push(`${response.replaced.length} ${response.replaced.length === 1 ? "receta actualizada" : "recetas actualizadas"}`);
      toast.success(`${parts.join(" y ")} en el recetario`);
      queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
      queryClient.invalidateQueries({ queryKey: ["menuV2Recipe"] });
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const busy = importMutation.isPending;
  const validPreview = preview?.text === text ? preview : null;
  const free = limits ? Math.max(0, limits.max_recipes - limits.recipes_count) : Infinity;

  const copyPrompt = async () => {
    try { await copyTextToClipboard(buildRecipePrompt()); toast.success("Instrucciones copiadas. Pégalas en ChatGPT."); }
    catch { setShowPrompt(true); }
  };
  const runImport = () => {
    if (!isOnline) { toast.error("Importar necesita conexión a internet"); return; }
    const recipes = validPreview.recipes
      .map((recipe, index) => ({ recipe, index }))
      .filter(({ index }) => chosen.has(index))
      .map(({ recipe: { name, servings, prep_minutes, difficulty, tags, utensils, notes, steps, ingredients, existing }, index }) => ({
        name, servings, prep_minutes, difficulty, tags, utensils, notes, steps,
        ...(existing && modes[index] === "replace" ? { replace_id: existing.id } : {}),
        ingredients: ingredients.map(({ name: ingredientName, quantity, unit, pantry, item_id }) => ({ name: ingredientName, quantity, unit, pantry, item_id })),
      }));
    if (!recipes.length) { toast.error("Marca al menos una receta"); return; }
    const newOnes = recipes.filter((recipe) => !recipe.replace_id).length;
    if (newOnes > free) { toast.error(`Tu plan solo permite guardar ${free} ${free === 1 ? "receta nueva más" : "recetas nuevas más"}`); return; }
    importMutation.mutate(recipes);
  };

  const footer = (
    <div className="mn-sheet-actions">
      <div className="mn-actions-main">
      <button type="button" className="mn-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
      {validPreview ? (
        <button type="button" className="mn-primary" onClick={runImport} disabled={busy || !chosen.size || !isOnline}>
          {busy ? "Guardando…" : `Importar ${chosen.size} ${chosen.size === 1 ? "receta" : "recetas"}`}
        </button>
      ) : (
        <button type="button" className="mn-primary" onClick={() => previewMutation.mutate()} disabled={!text.trim() || previewMutation.isPending || !isOnline}>
          {previewMutation.isPending ? "Revisando…" : "Revisar"}
        </button>
      )}
      </div>
    </div>
  );

  return (
    <ModalFrame title="Importar recetas" onClose={onClose} busy={busy} width="680px" footer={footer}>
      <div className="mn-sheet">
        <div className="mn-banner">
          <span>Pide a ChatGPT las recetas con este formato y pega aquí la respuesta. Puedes importar hasta 20 a la vez.</span>
          <button type="button" className="mn-secondary" onClick={copyPrompt} style={{ minHeight: 40 }}><MdContentCopy aria-hidden="true" /> Copiar instrucciones para ChatGPT</button>
        </div>
        {showPrompt && (
          <label className="mn-field">Selecciona y copia estas instrucciones
            <textarea readOnly value={buildRecipePrompt()} rows={8} onFocus={(event) => event.target.select()} />
          </label>
        )}
        <label className="mn-field">Recetas
          <textarea value={text} onChange={(event) => setText(event.target.value)} rows={10} placeholder={RECIPE_FORMAT} disabled={busy} />
        </label>
        <button type="button" className="mn-link" onClick={() => setText(RECIPE_FORMAT)} disabled={busy}>Usar el ejemplo</button>

        {validPreview && validPreview.recipes.map((recipe, index) => {
          const hasErrors = recipe.errors?.length > 0;
          return (
            <section className="mn-group" key={index}>
              <div className="mn-group-head">
                <label style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                  <input type="checkbox" style={{ width: 22, height: 22 }} checked={chosen.has(index)} onChange={(event) => setChosen((current) => { const next = new Set(current); if (event.target.checked) next.add(index); else next.delete(index); return next; })} />
                  <span><b>{recipe.name || "Sin nombre"}</b><small>{recipe.servings} raciones{recipe.prep_minutes ? ` · ${recipe.prep_minutes} min` : ""} · {recipe.ingredients.length} ingredientes · {recipe.steps.length} pasos</small></span>
                </label>
              </div>
              {recipe.existing && (
                <div className="mn-exists">
                  <p className="mn-help"><span className="mn-badge is-free">Ya existe</span> Ya tienes «{recipe.existing.name}» en el recetario.</p>
                  <div className="mn-segment is-two" role="group" aria-label={`Qué hacer con ${recipe.existing.name}`}>
                    <button type="button" aria-pressed={modes[index] === "replace"} onClick={() => setModes((current) => ({ ...current, [index]: "replace" }))}>Reemplazar la existente</button>
                    <button type="button" aria-pressed={modes[index] === "new"} onClick={() => setModes((current) => ({ ...current, [index]: "new" }))}>Guardar como nueva</button>
                  </div>
                  {modes[index] === "replace"
                    ? (recipe.existing.changed
                      ? <><span className="mn-label">Cambios respecto a la que tienes</span><ChangeList lines={recipe.existing.lines} /><p className="mn-help">La versión anterior queda en su historial.</p></>
                      : <p className="mn-help">Es igual que la que ya tienes: no cambiará nada.</p>)
                    : <p className="mn-help">Tendrás dos recetas con el mismo nombre.</p>}
                </div>
              )}
              {hasErrors && <p className="mn-help" style={{ color: "#9a4b00" }}>Revisa: {recipe.errors.join(" · ")}. Puedes importarla igualmente y corregirla después.</p>}
              <div className="mn-ingredients">
                {recipe.ingredients.map((ingredient, position) => (
                  <div className="mn-ingredient" key={position}>
                    <span>
                      <b>{ingredient.name}</b>
                      {ingredient.pantry
                        ? <small className="is-pantry">De despensa</small>
                        : <small className={ingredient.match === "found" ? "" : "is-new"}>{MATCH_LABEL[ingredient.match]}{ingredient.match === "similar" && ingredient.suggestion ? `: ${ingredient.suggestion.name}?` : ""}</small>}
                    </span>
                    <strong>{describeAmount(ingredient.quantity, ingredient.unit)}</strong>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
        {validPreview && <p className="mn-help">Los productos parecidos o nuevos se confirman al añadir la receta a la compra; no se crea nada en tu catálogo ahora.</p>}
      </div>
    </ModalFrame>
  );
}
