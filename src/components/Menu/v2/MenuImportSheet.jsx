// Importar el menú de una semana pegado como texto (por ejemplo, desde ChatGPT).
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdChevronLeft, MdChevronRight, MdContentCopy } from "react-icons/md";
import ModalFrame from "../../Modal/ModalFrame";
import { importMenuV2, previewMenuImportV2 } from "../../../api/menuV2";
import { copyTextToClipboard } from "../../../utils/clipboard";
import { addDaysIso, capitalize, formatDay, longDay, weekRangeLabel } from "../menuUtils";
import { errorMessage } from "./keys";
import { RECIPE_FORMAT, RECIPE_UNITS } from "./RecipeImportSheet";
import { Switch } from "./shared";

const DAY_NAMES = ["LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO", "DOMINGO"];
const SAMPLE_DISHES = [
  ["Lentejas con verduras + Ensalada verde", "Tortilla de patatas"],
  ["Sobras de lentejas con verduras", "Crema de calabacín"],
  ["Pollo al horno con patatas", "Fuera"],
];

// Las dos comidas principales del hogar (Comida y Cena si existen).
const sampleMeals = (mealTypes) => {
  const active = mealTypes.filter((type) => type.active && !type.deleted_at);
  const pick = (name) => active.find((type) => type.name.toLowerCase() === name);
  const main = [pick("comida"), pick("cena")].filter(Boolean);
  return (main.length ? main : active.slice(0, 2)).map((type) => type.name);
};

const buildSample = (mealTypes) => {
  const meals = sampleMeals(mealTypes);
  return SAMPLE_DISHES.map((dishes, day) => [
    DAY_NAMES[day],
    ...meals.map((meal, index) => `${meal}: ${dishes[index] || dishes[0]}`),
  ].join("\n")).join("\n\n");
};

const buildPrompt = ({ mealTypes, householdSize, recipes, withRecipes }) => {
  const names = mealTypes.filter((type) => type.active && !type.deleted_at).map((type) => type.name);
  const known = recipes.map((recipe) => recipe.name).slice(0, 80);
  const lines = [
    `Quiero planificar el menú de una semana en mi app NotApp. En casa somos ${householdSize} ${householdSize === 1 ? "persona" : "personas"}.`,
    "Escríbemelo EXACTAMENTE con este formato, dentro de un bloque de texto, sin explicaciones:",
    "",
    "```text",
    buildSample(mealTypes),
    "...",
    "```",
    "",
    "Reglas:",
    "- Un bloque por día, de LUNES a DOMINGO, con el nombre del día solo en su línea.",
    `- Comidas que puedes usar: ${names.join(", ")}. Si no quiero planificar una, no la escribas.`,
    "- Varios platos en la misma comida, separados con « + ».",
    "- Para aprovechar lo que sobra de otro día, escribe «Sobras de» y el nombre exacto de ese plato.",
    "- Si ese día comemos fuera, escribe «Fuera».",
    "- Nombres de plato cortos, sin explicaciones ni cantidades.",
  ];
  if (known.length) lines.push(`- Si usas alguna de mis recetas, escribe su nombre exactamente igual: ${known.join(", ")}.`);
  if (withRecipes) {
    lines.push(
      "",
      `Después del menú, en el mismo bloque, escribe la receta de cada plato nuevo${known.length ? " (no hace falta para mis recetas)" : ""}, para ${householdSize} ${householdSize === 1 ? "persona" : "personas"}, con este formato:`,
      "",
      RECIPE_FORMAT,
      "",
      "- El nombre de la RECETA debe ser igual que en el menú.",
      "- Ingredientes con el formato «Nombre | cantidad | unidad».",
      `- Unidades permitidas: ${RECIPE_UNITS}.`,
      "- No hace falta receta para «Fuera» ni para las sobras.",
    );
  }
  lines.push("", "Lo que quiero para la semana: ");
  return lines.join("\n");
};

const dishBadge = (dish) => {
  if (dish.kind === "RECIPE") {
    return dish.recipe?.status === "new"
      ? { label: "Receta nueva", className: "is-recipe" }
      : { label: "Del recetario", className: "is-recipe" };
  }
  if (dish.kind === "LEFTOVER") {
    return { label: dish.leftover_of ? `Sobras del ${formatDay(dish.leftover_of.date, { weekday: "long" })}` : "Sobras", className: "is-leftover" };
  }
  if (dish.kind === "OUT") return { label: "Fuera", className: "is-out" };
  return { label: "Sin receta", className: "is-free" };
};

export default function MenuImportSheet({ homeId, initialWeek, mealTypes, householdSize, recipes, isOnline, onClose, onImported }) {
  const queryClient = useQueryClient();
  const [weekStart, setWeekStart] = useState(initialWeek);
  const [text, setText] = useState("");
  const [withRecipes, setWithRecipes] = useState(true);
  const [showPrompt, setShowPrompt] = useState(false);
  const [accept, setAccept] = useState(() => new Set());
  const [mode, setMode] = useState("replace");
  const [preview, setPreview] = useState(null);

  const prompt = useMemo(
    () => buildPrompt({ mealTypes, householdSize: Math.max(1, householdSize), recipes, withRecipes }),
    [mealTypes, householdSize, recipes, withRecipes],
  );

  const previewMutation = useMutation({
    mutationFn: (variables) => previewMenuImportV2(homeId, variables),
    onSuccess: (response, variables) => setPreview({ ...response, text: variables.text, week: variables.week_start }),
    onError: (error) => { setPreview(null); toast.error(errorMessage(error)); },
  });
  const importMutation = useMutation({
    mutationFn: () => importMenuV2(homeId, { text, week_start: weekStart, mode, accept_suggestions: [...accept] }),
    onSuccess: (response) => {
      const recipesText = response.recipes_created
        ? ` y ${response.recipes_created} ${response.recipes_created === 1 ? "receta nueva" : "recetas nuevas"}`
        : "";
      toast.success(`${response.created} ${response.created === 1 ? "plato" : "platos"}${recipesText} en el menú`);
      queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
      onImported?.(response.week_start);
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const busy = importMutation.isPending;
  const validPreview = preview?.text === text && preview?.week === weekStart ? preview : null;
  const runPreview = (nextAccept = accept) => {
    if (!isOnline) { toast.error("Importar necesita conexión a internet"); return; }
    previewMutation.mutate({ text, week_start: weekStart, mode, accept_suggestions: [...nextAccept] });
  };
  const toggleSuggestion = (key, checked) => {
    const next = new Set(accept);
    if (checked) next.add(key); else next.delete(key);
    setAccept(next);
    runPreview(next);
  };
  const changeWeek = (offset) => {
    setWeekStart((current) => addDaysIso(current, offset));
    setPreview(null);
  };
  const copyPrompt = async () => {
    try { await copyTextToClipboard(prompt); toast.success("Instrucciones copiadas. Pégalas en ChatGPT."); }
    catch { setShowPrompt(true); }
  };

  const footer = (
    <div className="mn-sheet-actions">
      <div className="mn-actions-main">
        <button type="button" className="mn-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
        {validPreview ? (
          <button type="button" className="mn-primary" onClick={() => importMutation.mutate()} disabled={busy || previewMutation.isPending || !isOnline}>
            {busy ? "Guardando…" : "Guardar menú"}
          </button>
        ) : (
          <button type="button" className="mn-primary" onClick={() => runPreview()} disabled={!text.trim() || previewMutation.isPending || !isOnline}>
            {previewMutation.isPending ? "Revisando…" : "Revisar"}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <ModalFrame title="Importar menú de la semana" onClose={onClose} busy={busy} width="680px" footer={footer}>
      <div className="mn-sheet">
        <div className="mn-weeknav mn-import-week">
          <button type="button" className="mn-icon is-bordered" onClick={() => changeWeek(-7)} aria-label="Semana anterior" disabled={busy}><MdChevronLeft /></button>
          <div className="mn-weeknav-label"><strong>Semana del {weekRangeLabel(weekStart)}</strong><span>Los días del texto se colocan en esta semana</span></div>
          <button type="button" className="mn-icon is-bordered" onClick={() => changeWeek(7)} aria-label="Semana siguiente" disabled={busy}><MdChevronRight /></button>
        </div>

        <div className="mn-banner">
          <span>Pide el menú a ChatGPT con estas instrucciones y pega aquí la respuesta. Ya llevan tus comidas, cuántos sois y los nombres de tus recetas.</span>
          <label className="mn-import-switch">
            <Switch checked={withRecipes} onChange={setWithRecipes} label="Pedir también las recetas" />
            <span>Pedir también las recetas de los platos nuevos</span>
          </label>
          <button type="button" className="mn-secondary" onClick={copyPrompt} style={{ minHeight: 40 }}><MdContentCopy aria-hidden="true" /> Copiar instrucciones para ChatGPT</button>
        </div>
        {showPrompt && (
          <label className="mn-field">Selecciona y copia estas instrucciones
            <textarea readOnly value={prompt} rows={8} onFocus={(event) => event.target.select()} />
          </label>
        )}
        <label className="mn-field">Menú
          <textarea value={text} onChange={(event) => setText(event.target.value)} rows={10} placeholder={buildSample(mealTypes)} disabled={busy} />
        </label>
        <button type="button" className="mn-link" onClick={() => setText(buildSample(mealTypes))} disabled={busy}>Usar el ejemplo</button>

        {validPreview && (
          <>
            <p className="mn-import-summary">
              <b>{validPreview.dish_count} {validPreview.dish_count === 1 ? "plato" : "platos"}</b>
              {validPreview.new_recipes.length > 0 && ` · ${validPreview.new_recipes.length} ${validPreview.new_recipes.length === 1 ? "receta nueva" : "recetas nuevas"}`}
            </p>
            {validPreview.warnings.map((warning) => <p key={warning} className="mn-help mn-import-warning">{warning}</p>)}

            {validPreview.days.map((day) => (
              <section className="mn-group mn-import-day" key={day.date}>
                <h4>{capitalize(longDay(day.date))}</h4>
                {day.meals.map((meal) => (
                  <div className="mn-import-meal" key={meal.meal_type_id}>
                    <span className="mn-import-meal-name">{meal.name}</span>
                    <ul>
                      {meal.dishes.map((dish) => {
                        const badge = dishBadge(dish);
                        return (
                          <li key={dish.key}>
                            <div className="mn-import-dish">
                              <span>{dish.title}</span>
                              <span className={`mn-badge ${badge.className}`}>{badge.label}</span>
                              {dish.extra_servings > 0 && <span className="mn-badge is-added">+{dish.extra_servings} táper{dish.extra_servings === 1 ? "" : "es"}</span>}
                            </div>
                            {(dish.suggestion || dish.accepted) && (
                              <label className="mn-import-suggestion">
                                <input type="checkbox" checked={accept.has(dish.key)} disabled={previewMutation.isPending || busy} onChange={(event) => toggleSuggestion(dish.key, event.target.checked)} />
                                <span>{dish.accepted ? "Usando la receta del recetario" : `¿Es tu receta «${dish.suggestion.name}»?`}</span>
                              </label>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </section>
            ))}

            {validPreview.new_recipes.length > 0 && (
              <section className="mn-group">
                <h4>Se guardarán en el recetario</h4>
                <ul className="mn-import-recipes">
                  {validPreview.new_recipes.map((recipe) => (
                    <li key={recipe.name}>
                      <b>{recipe.name}</b>
                      <small>{recipe.servings} raciones · {recipe.ingredients} ingredientes · {recipe.steps} pasos</small>
                      {recipe.errors.length > 0 && <small className="mn-import-warning">Revisa: {recipe.errors.join(" · ")}</small>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {validPreview.reused_recipes.length > 0 && (
              <p className="mn-help">Ya tenías {validPreview.reused_recipes.join(", ")}: se usa tu receta y no se duplica.</p>
            )}

            {validPreview.replace_count > 0 && (
              <div className="mn-import-mode" role="group" aria-label="Lo que ya hay en esa semana">
                <button type="button" className="mn-option" aria-pressed={mode === "replace"} onClick={() => setMode("replace")} disabled={busy}>
                  <span><strong>Sustituir lo que ya hay</strong><small>Se quitan {validPreview.replace_count} {validPreview.replace_count === 1 ? "plato" : "platos"} de las comidas que vienen en el texto. El resto de la semana no se toca.</small></span>
                </button>
                <button type="button" className="mn-option" aria-pressed={mode === "add"} onClick={() => setMode("add")} disabled={busy}>
                  <span><strong>Añadir sin borrar nada</strong><small>Los platos nuevos se suman a los que ya tenías.</small></span>
                </button>
              </div>
            )}
            <p className="mn-help">Todos los platos se ponen para los {Math.max(1, householdSize)} de casa. Si una receta da para más, lo que sobra se guarda como táper. Puedes cambiar cualquier plato después.</p>
          </>
        )}
      </div>
    </ModalFrame>
  );
}
