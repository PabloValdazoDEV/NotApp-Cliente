// Ficha de un plato: crear, editar, mover, repetir y borrar.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdSearch, MdStar } from "react-icons/md";
import ModalFrame from "../../Modal/ModalFrame";
import { createDish, deleteDish, duplicateDish, getLeftovers, updateDish } from "../../../api/menuV2";
import { DISH_KINDS, addDaysIso, capitalize, dishServings, formatAmount, formatDay, longDay } from "../menuUtils";
import { Avatar, Stepper } from "./shared";
import { errorMessage } from "./keys";

const normalize = (text = "") => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function DishSheet({ homeId, setup, people, dish, defaults, recipes = [], isOnline, onClose, onCreateRecipe, onOpenRecipe, onOpenSnapshot }) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(dish?.id);
  const mealTypes = setup.meal_types;
  const householdSize = people.filter((person) => person.household).length;

  const [kind, setKind] = useState(dish?.kind || defaults?.kind || "RECIPE");
  const [date, setDate] = useState(dish?.date || defaults?.date);
  const [mealTypeId, setMealTypeId] = useState(dish?.meal_type_id || defaults?.meal_type_id || mealTypes[0]?.id);
  const [recipeId, setRecipeId] = useState(dish?.recipe_id || defaults?.recipe_id || null);
  const [title, setTitle] = useState(dish && dish.kind !== "RECIPE" ? dish.title || "" : "");
  const [leftoverOf, setLeftoverOf] = useState(dish?.leftover_of?.id || null);
  const [time, setTime] = useState(dish?.time || "");
  const [notes, setNotes] = useState(dish?.notes || "");
  const [guests, setGuests] = useState(dish?.guests || 0);
  const [extra, setExtra] = useState(dish?.extra_servings || 0);
  // Si las raciones no cuadran con la receta: "whole" = hacerla entera y guardar
  // lo que sobra en táper (por defecto en platos nuevos); "adjust" = ajustar
  // ingredientes; "custom" = táperes elegidos a mano con el contador.
  const [portionMode, setPortionMode] = useState(dish ? "custom" : "whole");
  // Plato nuevo: vienen marcados todos los de casa; se quita a quien no come.
  const [selected, setSelected] = useState(() => new Set(dish
    ? [...(dish.user_ids || []).map((id) => `u:${id}`), ...(dish.diner_ids || []).map((id) => `d:${id}`)]
    : people.filter((person) => person.household).map((person) => person.key)));
  const [search, setSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const mealType = mealTypes.find((type) => type.id === mealTypeId);
  const recipe = recipes.find((item) => item.id === recipeId)
    || (recipeId && dish?.recipe_id === recipeId ? dish.recipe : null)
    || (recipeId && defaults?.recipe?.id === recipeId ? defaults.recipe : null);
  const snapshotOnly = isEdit && dish.kind === "RECIPE" && !dish.recipe_id && dish.recipe_from_snapshot;

  const leftoversQuery = useQuery({
    queryKey: ["menuV2", homeId, "leftovers", date, dish?.id || null],
    queryFn: () => getLeftovers(homeId, date, dish?.id),
    enabled: kind === "LEFTOVER" && Boolean(date) && isOnline,
  });
  const leftovers = useMemo(() => {
    const list = leftoversQuery.data?.leftovers || [];
    // El táper ya elegido sigue apareciendo aunque se haya agotado.
    if (dish?.leftover_of && !list.some((item) => item.id === dish.leftover_of.id)) {
      return [{ ...dish.leftover_of, remaining: 0, total: 0 }, ...list];
    }
    return list;
  }, [leftoversQuery.data, dish]);

  const filteredRecipes = useMemo(() => {
    const term = normalize(search.trim());
    const list = term
      ? recipes.filter((item) => normalize(item.name).includes(term) || item.tags?.some((tag) => normalize(tag).includes(term)))
      : recipes;
    // Cada variante justo debajo de su receta original.
    const byId = new Map(recipes.map((item) => [item.id, item]));
    const rootOf = (item) => (item.variant_of_id && byId.has(item.variant_of_id) ? byId.get(item.variant_of_id) : item);
    return [...list]
      .sort((a, b) => {
        const rootA = rootOf(a);
        const rootB = rootOf(b);
        if (rootA.id !== rootB.id) return list.indexOf(rootA) - list.indexOf(rootB) || rootA.name.localeCompare(rootB.name, "es");
        return Number(Boolean(a.variant_of_id && a.id !== rootA.id)) - Number(Boolean(b.variant_of_id && b.id !== rootB.id));
      })
      .slice(0, 30);
  }, [recipes, search]);
  // Variantes de la receta elegida, para cambiar entre ellas con un toque.
  const recipeGroup = useMemo(() => {
    const current = recipes.find((item) => item.id === recipeId);
    if (!current) return [];
    const rootId = current.variant_of_id || current.id;
    const group = recipes.filter((item) => item.id === rootId || item.variant_of_id === rootId);
    return group.length > 1 ? group.sort((a, b) => Number(Boolean(a.variant_of_id)) - Number(Boolean(b.variant_of_id))) : [];
  }, [recipes, recipeId]);

  const togglePerson = (key) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  const people_ = {
    user_ids: [...selected].filter((key) => key.startsWith("u:")).map((key) => key.slice(2)),
    diner_ids: [...selected].filter((key) => key.startsWith("d:")).map((key) => key.slice(2)),
    guests,
  };
  const eaters = dishServings({ ...people_, extra_servings: 0 }, householdSize);
  const recipeServings = kind === "RECIPE" ? recipe?.servings || 0 : 0;
  const mismatch = recipeServings > 0 && eaters % recipeServings !== 0;
  const wholeServings = recipeServings ? Math.ceil(eaters / recipeServings) * recipeServings : eaters;
  const canKeepTapers = kind === "RECIPE" || kind === "FREE";
  const tapers = !canKeepTapers ? 0
    : portionMode === "whole" && mismatch ? wholeServings - eaters
    : portionMode === "adjust" && mismatch ? 0
    : extra;
  const draft = { ...people_, extra_servings: tapers };
  const servings = eaters + tapers;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
  const saveMutation = useMutation({
    mutationFn: (payload) => (isEdit ? updateDish(dish.id, payload) : createDish(homeId, payload)),
    onSuccess: () => {
      toast.success(isEdit ? "Plato guardado" : "Plato añadido");
      invalidate();
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteDish(dish.id),
    onSuccess: () => { toast.success("Plato quitado"); invalidate(); onClose(); },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const repeatMutation = useMutation({
    mutationFn: () => duplicateDish(dish.id, { date: addDaysIso(dish.date, 1), meal_type_id: dish.meal_type_id }),
    onSuccess: () => { toast.success(`Repetido el ${formatDay(addDaysIso(dish.date, 1), { weekday: "long", day: "numeric" })}`); invalidate(); onClose(); },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const busy = saveMutation.isPending || deleteMutation.isPending || repeatMutation.isPending;

  const save = () => {
    if (!isOnline) { toast.error("Guardar el menú necesita conexión a internet"); return; }
    if (kind === "RECIPE" && !recipeId && !snapshotOnly) { toast.error("Elige una receta del recetario"); return; }
    if (kind === "FREE" && !title.trim()) { toast.error("Escribe el nombre del plato"); return; }
    if (kind === "LEFTOVER" && !leftoverOf && !title.trim()) { toast.error("Elige un táper o escribe qué sobró"); return; }
    saveMutation.mutate({
      date,
      meal_type_id: mealTypeId,
      kind,
      time: time || null,
      notes: notes.trim() || null,
      recipe_id: kind === "RECIPE" ? recipeId : null,
      leftover_of_id: kind === "LEFTOVER" ? leftoverOf : null,
      title: kind === "RECIPE" ? null : title.trim() || null,
      ...draft,
    });
  };

  const footer = confirmDelete ? (
    <div className="mn-sheet-actions">
      <span className="mn-actions-note">¿Quitar este plato del menú?</span>
      <div className="mn-actions-main">
        <button type="button" className="mn-secondary" onClick={() => setConfirmDelete(false)} disabled={busy}>No</button>
        <button type="button" className="mn-primary notapp-modal-danger-button" onClick={() => deleteMutation.mutate()} disabled={busy || !isOnline}>Sí, quitar</button>
      </div>
    </div>
  ) : (
    <div className="mn-sheet-actions">
      {isEdit && <button type="button" className="mn-danger" onClick={() => setConfirmDelete(true)} disabled={busy}>Quitar</button>}
      {isEdit && <button type="button" className="mn-link" onClick={() => repeatMutation.mutate()} disabled={busy || !isOnline}>Repetir mañana</button>}
      <div className="mn-actions-main">
        <button type="button" className="mn-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
        <button type="button" className="mn-primary" onClick={save} disabled={busy || !isOnline}>
          {saveMutation.isPending ? "Guardando…" : isEdit ? "Guardar" : "Añadir"}
        </button>
      </div>
    </div>
  );

  const slotText = `${mealType?.name || "Plato"} del ${formatDay(date, { weekday: "long", day: "numeric" })}`;
  // Al editar queda claro que solo se cambia este día, no la receta.
  const titleText = isEdit ? `Este plato · ${slotText}` : capitalize(slotText);

  return (
    <ModalFrame title={titleText} onClose={onClose} busy={busy} width="560px" footer={footer}>
      <div className="mn-sheet">
        <div className="mn-section">
          <span className="mn-label" id="mn-kind-label">Qué se come</span>
          <div className="mn-segment" role="group" aria-labelledby="mn-kind-label">
            {DISH_KINDS.map((option) => (
              <button key={option.value} type="button" aria-pressed={kind === option.value} onClick={() => setKind(option.value)}>{option.label}</button>
            ))}
          </div>
          <p className="mn-help">{DISH_KINDS.find((option) => option.value === kind)?.help}</p>
        </div>

        {kind === "RECIPE" && (
          <div className="mn-section">
            <span className="mn-label">Receta</span>
            {snapshotOnly && !recipeId && (
              <p className="mn-help">
                La receta «{dish.title}» se borró del recetario. Este plato conserva su copia; puedes dejarla o elegir otra.{" "}
                {onOpenSnapshot && <button type="button" className="mn-link" onClick={onOpenSnapshot}>Ver la receta guardada</button>}
              </p>
            )}
            {recipe ? (
              <button type="button" className="mn-option is-blue" aria-pressed="true" onClick={() => setRecipeId(null)}>
                <span style={{ flex: 1 }}><strong>{recipe.name}</strong><small>Para {recipe.servings} {recipe.servings === 1 ? "ración" : "raciones"}{recipe.prep_minutes ? ` · ${recipe.prep_minutes} min` : ""} · toca para cambiarla</small></span>
              </button>
            ) : null}
            {recipeGroup.length > 0 && (
              <div className="mn-variant-switch">
                <span className="mn-label">Variante</span>
                <div className="mn-chips" role="group" aria-label="Variante de la receta">
                  {recipeGroup.map((item) => (
                    <button type="button" key={item.id} className="mn-chip" aria-pressed={item.id === recipeId} onClick={() => setRecipeId(item.id)}>
                      {item.variant_of_id ? item.variant_label || item.name : "Original"}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {recipe && onOpenRecipe && <button type="button" className="mn-link" onClick={() => onOpenRecipe(recipe.id)}>Ver la receta</button>}
            {recipe ? null : recipes.length === 0 ? (
              <div className="mn-banner">
                <span>Todavía no hay recetas en el recetario.</span>
                <button type="button" className="mn-link" onClick={onCreateRecipe}>Crear una receta</button>
              </div>
            ) : (
              <>
                <label className="mn-search">
                  <MdSearch aria-hidden="true" />
                  <span className="mn-sr">Buscar receta</span>
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar en el recetario" />
                </label>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 260, overflowY: "auto" }}>
                  {filteredRecipes.map((item) => (
                    <button key={item.id} type="button" className="mn-option is-blue" aria-pressed="false" onClick={() => setRecipeId(item.id)}>
                      {item.favorite && <MdStar aria-label="Favorita" style={{ color: "#d97706" }} />}
                      <span style={{ flex: 1, paddingLeft: item.variant_of_id && recipes.some((other) => other.id === item.variant_of_id) ? 14 : 0 }}><strong>{item.name}</strong><small>{item.variant_of_id && recipes.some((other) => other.id === item.variant_of_id) ? "Variante · " : ""}{item.servings} raciones{item.prep_minutes ? ` · ${item.prep_minutes} min` : ""}{item.tags?.length ? ` · ${item.tags.slice(0, 3).join(", ")}` : ""}</small></span>
                    </button>
                  ))}
                  {!filteredRecipes.length && <p className="mn-help">No hay recetas con ese nombre.</p>}
                </div>
                <button type="button" className="mn-link" onClick={onCreateRecipe}>+ Crear una receta nueva</button>
              </>
            )}
          </div>
        )}

        {kind === "LEFTOVER" && (
          <div className="mn-section">
            <span className="mn-label">Qué táper</span>
            {leftoversQuery.isLoading && <p className="mn-help">Buscando táperes…</p>}
            {leftovers.map((item) => (
              <button key={item.id} type="button" className="mn-option" aria-pressed={leftoverOf === item.id} onClick={() => { setLeftoverOf(item.id); setTitle(""); }}>
                <span style={{ flex: 1 }}>
                  <strong>{item.title}</strong>
                  <small>Cocinado el {formatDay(item.date, { weekday: "long", day: "numeric" })}{item.total ? ` · quedan ${item.remaining} de ${item.total}` : ""}</small>
                </span>
              </button>
            ))}
            {!leftoversQuery.isLoading && !leftovers.length && (
              <p className="mn-help">No hay táperes guardados de las dos últimas semanas. Para tenerlos, añade «táperes» al cocinar una receta.</p>
            )}
            <label className="mn-field">
              {leftovers.length ? "O escribe qué sobró" : "Qué sobró"}
              <input value={title} onChange={(event) => { setTitle(event.target.value); if (event.target.value) setLeftoverOf(null); }} placeholder="Ej.: lentejas del domingo" maxLength={120} />
            </label>
          </div>
        )}

        {(kind === "FREE" || kind === "OUT") && (
          <label className="mn-field">
            {kind === "OUT" ? "Dónde (opcional)" : "Nombre del plato"}
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={kind === "OUT" ? "Come fuera" : "Ej.: ensalada y tortilla"} maxLength={120} />
          </label>
        )}

        {kind !== "OUT" && (
          <div className="mn-section">
            <span className="mn-label">Quién come</span>
            {selected.size === 0 && guests === 0 && <p className="mn-help">Sin marcar a nadie, cuenta como todo el hogar ({householdSize} {householdSize === 1 ? "persona" : "personas"}).</p>}
            <div className="mn-people">
              {people.filter((person) => person.household || selected.has(person.key)).map((person) => (
                <button key={person.key} type="button" className="mn-person" aria-pressed={selected.has(person.key)} onClick={() => togglePerson(person.key)}>
                  <Avatar person={person} />
                  <span>{person.name}<small>{person.sub}</small></span>
                </button>
              ))}
            </div>
            <div className="mn-stepper-row">
              <span>Personas extra<small>Invitados u otros que comen ese día</small></span>
              <Stepper value={guests} onChange={setGuests} label="Personas extra" />
            </div>
            {canKeepTapers && (
              <div className="mn-stepper-row">
                <span>Táperes<small>Raciones de más para comer otro día</small></span>
                <Stepper value={tapers} onChange={(value) => { setPortionMode("custom"); setExtra(value); }} label="Táperes" />
              </div>
            )}
          </div>
        )}

        {kind === "RECIPE" && (recipe || snapshotOnly) && (
          <div className="mn-calc" aria-live="polite">
            {mismatch && portionMode !== "custom" && (
              <div className="mn-section" style={{ gap: 6 }}>
                <span className="mn-label">{eaters === 1 ? "Come 1 persona" : `Coméis ${eaters}`} y la receta es para {recipeServings}.</span>
                <button type="button" className="mn-option is-blue" aria-pressed={portionMode === "whole"} onClick={() => setPortionMode("whole")}>
                  <span style={{ flex: 1 }}><strong>{wholeServings === recipeServings ? "Hacer la receta entera" : `Hacer la receta ×${wholeServings / recipeServings}`}</strong><small>{wholeServings - eaters === 1 ? "Sobra 1 ración: se guarda como táper." : `Sobran ${wholeServings - eaters} raciones: se guardan como táperes.`}</small></span>
                </button>
                <button type="button" className="mn-option is-blue" aria-pressed={portionMode === "adjust"} onClick={() => setPortionMode("adjust")}>
                  <span style={{ flex: 1 }}><strong>Ajustar a {eaters} {eaters === 1 ? "ración" : "raciones"}</strong><small>Los ingredientes se multiplican ×{formatAmount(eaters / recipeServings)}.</small></span>
                </button>
              </div>
            )}
            <span style={{ fontSize: 13 }}>
              {[
                eaters - guests > 0 ? `${eaters - guests} de casa` : null,
                guests ? `${guests} extra` : null,
                tapers ? `${tapers} ${tapers === 1 ? "táper" : "táperes"}` : null,
              ].filter(Boolean).join(" + ")}
            </span>
            <div className="mn-calc-total">
              <strong>Se cocinan {servings} {servings === 1 ? "ración" : "raciones"}</strong>
              {recipeServings > 0 && recipeServings !== servings && (
                <span>La receta es para {recipeServings}: los ingredientes se multiplican ×{formatAmount(servings / recipeServings)}</span>
              )}
            </div>
          </div>
        )}

        <details>
          <summary className="mn-label" style={{ cursor: "pointer", minHeight: 32 }}>Día, hora y notas</summary>
          <div className="mn-sheet" style={{ marginTop: 12, gap: 12 }}>
            <div className="mn-row">
              <label className="mn-field">Día
                <input type="date" value={date} onChange={(event) => event.target.value && setDate(event.target.value)} />
              </label>
              <label className="mn-field">Comida
                <select value={mealTypeId} onChange={(event) => setMealTypeId(event.target.value)}>
                  {mealTypes.filter((type) => type.active || type.id === mealTypeId).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                  {!mealTypes.some((type) => type.id === mealTypeId) && <option value={mealTypeId}>Tipo eliminado</option>}
                </select>
              </label>
            </div>
            <label className="mn-field">Hora (opcional)
              <input type="time" value={time} onChange={(event) => setTime(event.target.value)} placeholder={mealType?.default_time || ""} />
              {!time && mealType?.default_time && <span className="mn-help">Si la dejas vacía, se usa la de {mealType.name.toLowerCase()} ({mealType.default_time}).</span>}
            </label>
            <label className="mn-field">Notas
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} placeholder="Ej.: sacar el pollo del congelador la noche antes" />
            </label>
            {date !== (dish?.date || defaults?.date) && <p className="mn-help">Se moverá al {longDay(date)}.</p>}
          </div>
        </details>
      </div>
    </ModalFrame>
  );
}
