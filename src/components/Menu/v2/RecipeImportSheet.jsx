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

export const RECIPE_FORMAT = `RECETA: Lentejas con verduras
RACIONES: 4
TIEMPO: 45
ETIQUETAS: Táper, Congelable
INGREDIENTES:
- Lentejas pardinas | 300 | g
- Zanahoria | 2 | ud
- Diente de ajo | 2 | diente
- Aceite de oliva | 2 | cucharada
- Sal | al gusto
PASOS:
1. Sofríe la verdura picada con el aceite.
2. Añade las lentejas y cubre con agua.
3. Cuece 40 minutos y sala al final.`;

export const RECIPE_UNITS = "g, kg, ml, l, ud, diente, cucharada, cucharadita, pizca, rodaja, hoja, rama, chorrito, puñado, lata, paquete, bote, sobre o «al gusto»";

const buildRecipePrompt = () => [
  "Quiero guardar recetas en mi app NotApp. Escríbemelas EXACTAMENTE con este formato, dentro de un bloque de texto, sin explicaciones:",
  "",
  "```text",
  RECIPE_FORMAT,
  "```",
  "",
  "Reglas:",
  "- Una línea «RECETA:» por cada receta. Puedes poner varias seguidas (máximo 20).",
  "- Ingredientes con el formato «Nombre | cantidad | unidad».",
  `- Unidades permitidas: ${RECIPE_UNITS}.`,
  "- TIEMPO en minutos, solo el número.",
  "- Nombres de ingredientes cortos y genéricos (como aparecerían en una lista de la compra).",
  "",
  "Las recetas que quiero son: ",
].join("\n");

const MATCH_LABEL = { found: "En tu catálogo", similar: "Parecido en tu catálogo", new: "Producto nuevo" };

export default function RecipeImportSheet({ homeId, isOnline, limits, onClose }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [chosen, setChosen] = useState(new Set());
  const [showPrompt, setShowPrompt] = useState(false);

  const previewMutation = useMutation({
    mutationFn: () => previewRecipeImport(homeId, text),
    onSuccess: (response) => {
      setPreview({ text, recipes: response.recipes });
      setChosen(new Set(response.recipes.map((recipe, index) => (recipe.errors?.length ? null : index)).filter((index) => index !== null)));
    },
    onError: (error) => { setPreview(null); toast.error(errorMessage(error)); },
  });
  const importMutation = useMutation({
    mutationFn: (recipes) => importRecipes(homeId, recipes),
    onSuccess: (response) => {
      toast.success(`${response.recipes.length} ${response.recipes.length === 1 ? "receta guardada" : "recetas guardadas"} en el recetario`);
      queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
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
      .filter((_, index) => chosen.has(index))
      .map(({ name, servings, prep_minutes, difficulty, tags, notes, steps, ingredients }) => ({
        name, servings, prep_minutes, difficulty, tags, notes, steps,
        ingredients: ingredients.map(({ name: ingredientName, quantity, unit, pantry, item_id }) => ({ name: ingredientName, quantity, unit, pantry, item_id })),
      }));
    if (!recipes.length) { toast.error("Marca al menos una receta"); return; }
    if (recipes.length > free) { toast.error(`Tu plan solo permite guardar ${free} ${free === 1 ? "receta más" : "recetas más"}`); return; }
    importMutation.mutate(recipes);
  };

  const footer = (
    <div className="mn-sheet-actions">
      <div className="mn-actions-main">
      <button type="button" className="mn-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
      {validPreview ? (
        <button type="button" className="mn-primary" onClick={runImport} disabled={busy || !chosen.size || !isOnline}>
          {busy ? "Guardando…" : `Guardar ${chosen.size} ${chosen.size === 1 ? "receta" : "recetas"}`}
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
