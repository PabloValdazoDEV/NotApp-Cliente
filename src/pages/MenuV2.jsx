// Menú del hogar (v2): día, semana y recetario.
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import { useAtomValue } from "jotai";
import toast from "react-hot-toast";
import { MdAdd, MdChevronLeft, MdChevronRight, MdContentCopy, MdFileDownload, MdFileUpload, MdSearch, MdShoppingCart, MdTune, MdStar } from "react-icons/md";
import { user } from "../store/userAtom";
import useOnlineStatus from "../hooks/useOnlineStatus";
import { copyWeek, getMenuSetup, getMenuWeek, getRecipes, updateDish } from "../api/menuV2";
import { PageSkeleton } from "../components/Skeleton/Skeleton";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import ButtonSecondary from "../components/Buttons/ButtonSecondary";
import ModalFrame from "../components/Modal/ModalFrame";
import {
  KIND_BADGES, addDaysIso, buildPeople, capitalize, dishMatchesPerson, dishServings, dishSummary, formatDay,
  longDay, plural, shortWeekday, slotsForDay, weekDays, weekRangeLabel, weekStartIso,
} from "../components/Menu/menuUtils";
import { DishAvatars } from "../components/Menu/v2/shared";
import { errorMessage, menuKeys } from "../components/Menu/v2/keys";
import DishSheet from "../components/Menu/v2/DishSheet";
import RecipeSheet from "../components/Menu/v2/RecipeSheet";
import RecipeImportSheet from "../components/Menu/v2/RecipeImportSheet";
import MenuImportSheet from "../components/Menu/v2/MenuImportSheet";
import ShoppingSheet from "../components/Menu/v2/ShoppingSheet";
import SettingsSheet from "../components/Menu/v2/SettingsSheet";
import RecipesExportSheet from "../components/Menu/v2/RecipesExportSheet";
import { DishSnapshotSheet } from "../components/Menu/v2/RecipeTools";
import "../components/Menu/Menu.css";
import "../components/Menu/MenuV2.css";

const RECIPE_PAGE = 40;

const VIEWS = [
  { id: "day", label: "Día" },
  { id: "week", label: "Semana" },
  { id: "recipes", label: "Recetas" },
];

const normalize = (text = "") => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function useMediaQuery(query) {
  const get = () => typeof window !== "undefined" && window.matchMedia?.(query).matches;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return undefined;
    const onChange = () => setMatches(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

function DishRow({ dish, peopleByKey, householdSize, mealType, onOpen }) {
  const badge = KIND_BADGES[dish.kind];
  const summary = dishSummary(dish, householdSize);
  const showTime = dish.time && dish.time !== mealType?.default_time;
  return (
    <button type="button" className="mn-dish" onClick={() => onOpen(dish)}>
      <span className="mn-dish-body">
        <span className="mn-dish-title">{dish.title}</span>
        <span className="mn-dish-meta">
          <span className={`mn-badge ${badge.className}`}>{badge.label}</span>
          {summary && <span>{summary}</span>}
          {showTime && <span>· {dish.time}</span>}
          {dish.extra_servings > 0 && dish.leftovers_remaining > 0 && dish.leftovers_remaining < dish.extra_servings && <span>· quedan {dish.leftovers_remaining}</span>}
          {dish.added_to_list_at && <span className="mn-badge is-added">En la compra</span>}
          {dish.recipe_from_snapshot && <span>· receta borrada</span>}
          {dish.cooked_with_old_version && <span>· con una versión anterior</span>}
        </span>
        {dish.notes && <span className="mn-dish-notes">{dish.notes}</span>}
      </span>
      {dish.kind !== "OUT" && <DishAvatars dish={dish} peopleByKey={peopleByKey} />}
    </button>
  );
}

// Se muestra dentro del hogar, como Listas o Productos.
export default function MenuV2({ homeId: homeIdProp }) {
  const params = useParams();
  const homeId = homeIdProp || params.hogar_id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();
  const currentUser = useAtomValue(user);
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const [view, setView] = useState("day");
  const [selectedDate, setSelectedDate] = useState(null);
  const [personFilter, setPersonFilter] = useState("all");
  const [sheet, setSheet] = useState(null);
  const [recipeSearch, setRecipeSearch] = useState("");
  const [recipeTag, setRecipeTag] = useState(null);
  // El recetario se muestra por tandas para que no pese con muchas recetas.
  const [recipeLimit, setRecipeLimit] = useState(RECIPE_PAGE);
  const [confirmCopy, setConfirmCopy] = useState(null);

  const setupQuery = useQuery({
    queryKey: menuKeys.setup(homeId),
    queryFn: () => getMenuSetup(homeId),
    retry: (count, error) => error?.status !== 403 && error?.status !== 404 && count < 2,
  });
  const setup = setupQuery.data;
  const today = setup?.today;
  const date = selectedDate || today;
  const weekStart = date ? weekStartIso(date) : null;

  const weekQuery = useQuery({
    queryKey: menuKeys.week(homeId, weekStart),
    queryFn: () => getMenuWeek(homeId, weekStart),
    enabled: Boolean(weekStart),
    placeholderData: (previous) => previous,
    refetchInterval: 60000,
  });
  const recipesQuery = useQuery({
    queryKey: menuKeys.recipes(homeId),
    queryFn: () => getRecipes(homeId),
    enabled: Boolean(setup),
  });


  const people = useMemo(() => buildPeople(setup?.people, currentUser?.id), [setup, currentUser?.id]);
  const peopleByKey = useMemo(() => new Map(people.map((person) => [person.key, person])), [people]);
  const householdSize = people.filter((person) => person.household).length;
  const mealTypes = useMemo(() => setup?.meal_types || [], [setup]);
  // Solo se pinta la semana pedida (nunca la anterior mientras carga la nueva).
  const week = weekQuery.data?.week_start === weekStart ? weekQuery.data : null;
  const allDishes = useMemo(() => week?.dishes || [], [week]);
  const dishes = useMemo(() => allDishes.filter((dish) => dishMatchesPerson(dish, personFilter)), [allDishes, personFilter]);
  const hiddenTypes = week?.hidden_meal_types || [];
  const days = weekStart ? weekDays(weekStart) : [];
  const recipes = useMemo(() => recipesQuery.data?.recipes || [], [recipesQuery.data]);

  const copyMutation = useMutation({
    mutationFn: ({ from, to }) => copyWeek(homeId, from, to),
    onSuccess: (response, { to }) => {
      toast.success(`${response.copied} ${response.copied === 1 ? "plato copiado" : "platos copiados"}`);
      queryClient.invalidateQueries({ queryKey: menuKeys.weeks(homeId) });
      setSelectedDate(to);
      setConfirmCopy(null);
    },
    onError: (error) => { toast.error(errorMessage(error)); setConfirmCopy(null); },
  });

  if (setupQuery.isLoading) {
    return <div className="mn-embedded"><PageSkeleton /></div>;
  }
  if (!setup) {
    return (
      <div className="mn-embedded">
        <div className="ux-house-empty">
          <p>No se ha podido cargar el menú. {errorMessage(setupQuery.error, "Comprueba tu conexión.")}</p>
          <ButtonSecondary onClick={() => setupQuery.refetch()}>Reintentar</ButtonSecondary>
        </div>
      </div>
    );
  }

  const close = () => setSheet(null);
  // Un plato con receta abre la receta con las cantidades de ese día; el resto, la ficha del plato.
  const openDish = (dish) => setSheet(dish.kind === "RECIPE" && dish.recipe_id
    ? { type: "recipe", recipeId: dish.recipe_id, dish }
    : { type: "dish", dish });
  const dishContextFor = (dish) => {
    if (!dish) return null;
    const diners = (dish.user_ids?.length || 0) + (dish.diner_ids?.length || 0);
    const home = diners || (dish.guests ? 0 : Math.max(1, householdSize));
    const parts = [];
    if (home) parts.push(`${home} de casa`);
    if (dish.guests) parts.push(`${dish.guests} extra`);
    if (dish.extra_servings) parts.push(`${dish.extra_servings} ${dish.extra_servings === 1 ? "táper" : "táperes"}`);
    const mealName = mealTypes.find((type) => type.id === dish.meal_type_id)?.name
      || hiddenTypes.find((type) => type.id === dish.meal_type_id)?.name || "Plato";
    return {
      servings: dishServings(dish, householdSize),
      label: `${mealName} · ${capitalize(longDay(dish.date))}`,
      detail: parts.join(" + "),
      dishId: dish.id,
      usedOldVersion: Boolean(dish.cooked_with_old_version),
      version: dish.recipe_version,
      onEditDish: () => setSheet({ type: "dish", dish }),
    };
  };
  const addDish = (day, mealTypeId, extra = {}) => {
    if (!isOnline) { toast.error("Planificar necesita conexión a internet"); return; }
    setSheet({ type: "dish", defaults: { date: day, meal_type_id: mealTypeId, ...extra } });
  };
  const openShopping = () => {
    if (!isOnline) { toast.error("Añadir a la compra necesita conexión a internet"); return; }
    setSheet({ type: "shopping", scope: { type: "range", start: weekStart, end: addDaysIso(weekStart, 6), label: `Semana del ${weekRangeLabel(weekStart)}`, defaultListTitle: `Compra ${weekRangeLabel(weekStart)}` } });
  };
  const requestCopy = (from, to) => {
    if (!isOnline) { toast.error("Copiar necesita conexión a internet"); return; }
    setConfirmCopy({ from, to });
  };

  const openMenuImport = () => {
    if (!isOnline) { toast.error("Importar necesita conexión a internet"); return; }
    setSheet({ type: "menuImport" });
  };

  const weekLabel = weekStart === weekStartIso(today)
    ? "Esta semana"
    : weekStart === addDaysIso(weekStartIso(today), 7) ? "La semana que viene"
    : weekStart === addDaysIso(weekStartIso(today), -7) ? "La semana pasada"
    : weekStart < weekStartIso(today) ? "Semana pasada" : "Semana próxima";
  const dayHasDishes = (day) => allDishes.some((dish) => dish.date === day);
  const recipeDishes = allDishes.filter((dish) => dish.kind === "RECIPE");
  const pendingShopping = recipeDishes.filter((dish) => !dish.added_to_list_at).length;
  const showFilters = view !== "recipes" && people.length > 1;

  // ---------------------------------------------------------------------
  // Vistas
  // ---------------------------------------------------------------------
  const renderSlots = (day) => {
    const slots = slotsForDay(mealTypes, hiddenTypes, dishes, day);
    if (!slots.length) {
      return <p className="mn-empty-note">No hay comidas activas. Actívalas en Ajustes.</p>;
    }
    return slots.map(({ type, dishes: list }) => (
      <section className={`mn-slot${type.active && !type.deleted_at ? "" : " is-hidden-type"}`} key={type.id} aria-label={type.name}>
        <div className="mn-slot-head">
          <h3>{type.name} {type.default_time && <small>{type.default_time}</small>}{!type.active || type.deleted_at ? <small> · oculta</small> : null}</h3>
          {type.active && !type.deleted_at && (
            <button type="button" className="mn-icon" aria-label={`Añadir plato a ${type.name}`} onClick={() => addDish(day, type.id)} disabled={!isOnline}><MdAdd /></button>
          )}
        </div>
        {list.map((dish) => <DishRow key={dish.id} dish={dish} mealType={type} peopleByKey={peopleByKey} householdSize={householdSize} onOpen={openDish} />)}
        {!list.length && <button type="button" className="mn-add-dish" onClick={() => addDish(day, type.id)} disabled={!isOnline}>Sin planificar · Añadir</button>}
      </section>
    ));
  };

  const weekTypes = (() => {
    const all = [...mealTypes, ...hiddenTypes.filter((type) => !mealTypes.some((item) => item.id === type.id))];
    return all.filter((type) => (type.active && !type.deleted_at) || dishes.some((dish) => dish.meal_type_id === type.id));
  })();

  const weekActions = (
    <div className="mn-week-actions">
      <button type="button" className="mn-secondary" onClick={() => requestCopy(addDaysIso(weekStart, -7), weekStart)} disabled={!isOnline}><MdContentCopy aria-hidden="true" /> Copiar la anterior</button>
      <button type="button" className="mn-secondary" onClick={() => requestCopy(weekStart, addDaysIso(weekStart, 7))} disabled={!isOnline || !allDishes.length}><MdContentCopy aria-hidden="true" /> Repetir la próxima</button>
      <button type="button" className="mn-secondary" onClick={openMenuImport} disabled={!isOnline}><MdFileUpload aria-hidden="true" /> Importar menú</button>
    </div>
  );

  const renderWeek = () => {
    if (isDesktop) {
      return (
        <div className="mn-grid-wrap">
          <div className="mn-grid" role="table" aria-label={`Menú de la semana del ${weekRangeLabel(weekStart)}`}>
            <div className="mn-grid-row" role="row">
              <span role="columnheader" />
              {days.map((day) => (
                <button type="button" role="columnheader" key={day} className={`mn-grid-head${day === today ? " is-today" : ""}`} style={{ border: 0, background: day === today ? undefined : "transparent", cursor: "pointer" }} onClick={() => { setSelectedDate(day); setView("day"); }} aria-label={`Ver el ${longDay(day)}`}>
                  <span>{shortWeekday(day)}</span><strong>{Number(day.slice(8))}</strong>
                </button>
              ))}
            </div>
            {weekTypes.map((type) => (
              <div className="mn-grid-row" role="row" key={type.id}>
                <div className="mn-grid-type" role="rowheader"><strong>{type.name}</strong>{type.default_time && <span>{type.default_time}</span>}</div>
                {days.map((day) => {
                  const cell = dishes.filter((dish) => dish.date === day && dish.meal_type_id === type.id).sort((a, b) => a.position - b.position);
                  return (
                    <div role="cell" key={day} className={`mn-grid-cell${day === today ? " is-today" : ""}`}>
                      {cell.map((dish) => (
                        <button type="button" key={dish.id} className="mn-grid-dish" onClick={() => openDish(dish)}>
                          <strong>{dish.title}</strong>
                          <span><span className={`mn-badge ${KIND_BADGES[dish.kind].className}`}>{KIND_BADGES[dish.kind].label}</span>{dish.kind !== "OUT" && <DishAvatars dish={dish} peopleByKey={peopleByKey} max={2} />}</span>
                        </button>
                      ))}
                      {type.active && !type.deleted_at && <button type="button" className="mn-grid-add" aria-label={`Añadir a ${type.name} del ${longDay(day)}`} onClick={() => addDish(day, type.id)} disabled={!isOnline} title="Añadir plato"><MdAdd aria-hidden="true" /></button>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      );
    }
    return days.map((day) => {
      const dayDishes = dishes.filter((dish) => dish.date === day);
      const lines = weekTypes
        .map((type) => ({ type, list: dayDishes.filter((dish) => dish.meal_type_id === type.id).sort((a, b) => a.position - b.position) }))
        .filter(({ list }) => list.length);
      return (
        <button type="button" key={day} className={`mn-week-day${day === today ? " is-today" : ""}`} onClick={() => { setSelectedDate(day); setView("day"); }}>
          <span className="mn-week-day-head">
            <strong>{formatDay(day, { weekday: "long", day: "numeric" })}</strong>
            <span>{day === today ? "Hoy" : dayDishes.length ? `${dayDishes.length} ${dayDishes.length === 1 ? "plato" : "platos"}` : ""}</span>
          </span>
          {lines.map(({ type, list }) => (
            <span className="mn-week-line" key={type.id}><span>{type.name}</span><span>{list.map((dish) => dish.title).join(" · ")}</span></span>
          ))}
          {!lines.length && <span className="mn-help">Sin planificar</span>}
        </button>
      );
    });
  };

  const tags = [...new Set(recipes.flatMap((recipe) => recipe.tags || []))].sort((a, b) => a.localeCompare(b, "es"));
  const matchesFilter = (recipe) => {
    const term = normalize(recipeSearch.trim());
    if (recipeTag === "__fav" && !recipe.favorite) return false;
    if (recipeTag && recipeTag !== "__fav" && !recipe.tags?.includes(recipeTag)) return false;
    if (!term) return true;
    return normalize(recipe.name).includes(term) || recipe.ingredient_names?.some((name) => normalize(name).includes(term));
  };
  // Las variantes se muestran dentro de la tarjeta de su receta original.
  const recipeIds = new Set(recipes.map((recipe) => recipe.id));
  const variantsOf = new Map();
  for (const recipe of recipes) {
    if (recipe.variant_of_id && recipeIds.has(recipe.variant_of_id)) {
      variantsOf.set(recipe.variant_of_id, [...(variantsOf.get(recipe.variant_of_id) || []), recipe]);
    }
  }
  const filteredRecipes = recipes.filter((recipe) => {
    if (recipe.variant_of_id && recipeIds.has(recipe.variant_of_id)) return false;
    return matchesFilter(recipe) || (variantsOf.get(recipe.id) || []).some(matchesFilter);
  });

  const renderRecipes = () => (
    <>
      <div className="mn-recipe-actions">
        <ButtonGeneral disabled={!isOnline} onClick={() => setSheet({ type: "newRecipe" })}>＋ Nueva receta</ButtonGeneral>
        <ButtonSecondary disabled={!isOnline} onClick={() => setSheet({ type: "import" })}><MdFileUpload aria-hidden="true" /> Importar</ButtonSecondary>
        <ButtonSecondary disabled={!isOnline || !recipes.length} onClick={() => setSheet({ type: "exportRecipes" })}><MdFileDownload aria-hidden="true" /> Exportar</ButtonSecondary>
      </div>
      <label className="mn-search">
        <MdSearch aria-hidden="true" />
        <span className="mn-sr">Buscar recetas</span>
        <input value={recipeSearch} onChange={(event) => { setRecipeSearch(event.target.value); setRecipeLimit(RECIPE_PAGE); }} placeholder="Buscar por nombre o ingrediente" />
      </label>
      {(tags.length > 0 || recipes.some((recipe) => recipe.favorite)) && (
        <div className="mn-chips" role="group" aria-label="Filtrar recetas">
          <button type="button" className="mn-chip" aria-pressed={!recipeTag} onClick={() => { setRecipeTag(null); setRecipeLimit(RECIPE_PAGE); }}>Todas</button>
          {recipes.some((recipe) => recipe.favorite) && <button type="button" className="mn-chip" aria-pressed={recipeTag === "__fav"} onClick={() => { setRecipeTag(recipeTag === "__fav" ? null : "__fav"); setRecipeLimit(RECIPE_PAGE); }}>★ Favoritas</button>}
          {tags.map((tag) => <button type="button" key={tag} className="mn-chip" aria-pressed={recipeTag === tag} onClick={() => { setRecipeTag(recipeTag === tag ? null : tag); setRecipeLimit(RECIPE_PAGE); }}>{tag}</button>)}
        </div>
      )}
      {recipesQuery.isLoading && <p className="mn-help">Cargando recetas…</p>}
      {recipesQuery.isError && <p className="mn-offline">{errorMessage(recipesQuery.error, "No se han podido cargar las recetas.")}</p>}
      {!recipesQuery.isLoading && !recipes.length && (
        <p className="mn-empty-note">El recetario está vacío. Crea tu primera receta o importa varias desde tu IA. Con recetas, el menú calcula los ingredientes de la compra según cuántos coméis.</p>
      )}
      {recipes.length > 0 && !filteredRecipes.length && <p className="mn-empty-note">No hay recetas con ese filtro.</p>}
      <div className="mn-recipe-grid">
        {filteredRecipes.slice(0, recipeLimit).map((recipe) => {
          const variants = variantsOf.get(recipe.id) || [];
          return (
            <div key={recipe.id} className="mn-recipe-card is-group">
              <button type="button" className="mn-recipe-main" onClick={() => setSheet({ type: "recipe", recipeId: recipe.id })}>
                <strong>{recipe.favorite && <MdStar aria-label="Favorita" style={{ color: "#d97706", verticalAlign: "-2px" }} />} {recipe.name}</strong>
                <span>{plural(recipe.servings, "ración", "raciones")}{recipe.prep_minutes ? ` · ${recipe.prep_minutes} min` : ""}{recipe.difficulty ? ` · ${recipe.difficulty}` : ""} · {plural(recipe.ingredient_names?.length || 0, "ingrediente", "ingredientes")}</span>
                {recipe.times_planned > 0 && <span>Planificada {recipe.times_planned} {recipe.times_planned === 1 ? "vez" : "veces"}</span>}
                {recipe.tags?.length > 0 && <span className="mn-tags">{recipe.tags.map((tag) => <span className="mn-tag" key={tag}>{tag}</span>)}</span>}
              </button>
              {variants.length > 0 && (
                <div className="mn-recipe-variants">
                  <span>Variantes</span>
                  {variants.map((variant) => (
                    <button type="button" key={variant.id} className="mn-chip" onClick={() => setSheet({ type: "recipe", recipeId: variant.id })}>
                      {variant.variant_label || variant.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {filteredRecipes.length > recipeLimit && (
        <button type="button" className="mn-dashed" onClick={() => setRecipeLimit((limit) => limit + RECIPE_PAGE)}>
          Mostrar más ({filteredRecipes.length - recipeLimit} {filteredRecipes.length - recipeLimit === 1 ? "restante" : "restantes"})
        </button>
      )}
      <p className="mn-help">{setup.limits.recipes_count} de {setup.limits.max_recipes} recetas de tu plan.</p>
    </>
  );

  // Pasar a la compra: al final del día y de la semana, sin ocupar la cabecera.
  const shoppingButton = week && (
    <div className="mn-shop-cta">
      <ButtonSecondary data-tour="menu-shopping" disabled={!isOnline} onClick={openShopping}><MdShoppingCart aria-hidden="true" /> Añadir la semana a la compra</ButtonSecondary>
      <p className="mn-help">{pendingShopping ? `${pendingShopping} ${pendingShopping === 1 ? "plato con receta" : "platos con receta"} sin añadir · ${weekRangeLabel(weekStart)}` : `Nada pendiente de añadir · ${weekRangeLabel(weekStart)}`}</p>
    </div>
  );

  return (
    <div className="mn-embedded">
      <div className="mn-controls">
        <div className="mn-controls-top">
          <div className="mn-tabs" role="tablist" aria-label="Vista del menú">
            {VIEWS.map((item) => <button key={item.id} type="button" role="tab" aria-selected={view === item.id} onClick={() => setView(item.id)}>{item.label}</button>)}
          </div>
          <button type="button" className="mn-icon is-bordered" onClick={() => setSheet({ type: "settings" })} aria-label="Comidas y personas del menú" title="Comidas y personas"><MdTune /></button>
        </div>
        {view !== "recipes" && (
          <div className="mn-weeknav">
            <button type="button" className="mn-icon is-bordered" onClick={() => setSelectedDate(addDaysIso(date, -7))} aria-label="Semana anterior"><MdChevronLeft /></button>
            <div className="mn-weeknav-label"><strong>{weekLabel}</strong><span>{weekRangeLabel(weekStart)}</span></div>
            <button type="button" className="mn-icon is-bordered" onClick={() => setSelectedDate(addDaysIso(date, 7))} aria-label="Semana siguiente"><MdChevronRight /></button>
            <button type="button" className="mn-today" onClick={() => setSelectedDate(today)} disabled={date === today}>Hoy</button>
          </div>
        )}
        {view === "day" && (
          <div className="mn-strip" role="group" aria-label="Días de la semana">
            {days.map((day) => (
              <button type="button" key={day} aria-pressed={day === date} className={`${day === today ? "is-today" : ""}${dayHasDishes(day) ? " has-dishes" : ""}`} onClick={() => setSelectedDate(day)} aria-label={`${longDay(day)}${dayHasDishes(day) ? ", con platos" : ", sin planificar"}`}>
                <span>{shortWeekday(day)}</span><strong>{Number(day.slice(8))}</strong><i aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        {showFilters && (
          <div className="mn-chips" role="group" aria-label="Ver el menú de">
            <button type="button" className="mn-chip" aria-pressed={personFilter === "all"} onClick={() => setPersonFilter("all")}>Todos</button>
            {people.filter((person) => person.household).map((person) => (
              <button type="button" key={person.key} className="mn-chip" aria-pressed={personFilter === person.key} onClick={() => setPersonFilter(personFilter === person.key ? "all" : person.key)}>{person.name}</button>
            ))}
          </div>
        )}
      </div>

      {!isOnline && <p className="mn-offline">Sin conexión. Ves la última versión guardada del menú; para cambiarlo necesitas internet.</p>}
      {weekQuery.isError && view !== "recipes" && <p className="mn-offline">{errorMessage(weekQuery.error, "No se ha podido cargar la semana.")}</p>}

      {view === "day" && (
        <>
          <h3 className="mn-day-title">{date === today ? "Hoy, " : ""}{date === today ? longDay(date) : capitalize(longDay(date))}</h3>
          {week ? renderSlots(date) : <PageSkeleton />}
          {week && !allDishes.length && (
            <div className="mn-import-hint">
              <span>¿Ya tienes el menú de esta semana? Pégalo y se reparte en los días.</span>
              <button type="button" className="mn-secondary" onClick={openMenuImport} disabled={!isOnline}><MdFileUpload aria-hidden="true" /> Importar menú</button>
            </div>
          )}
          {shoppingButton}
        </>
      )}

      {view === "week" && (
        <>
          {weekActions}
          {week ? renderWeek() : <PageSkeleton />}
          {shoppingButton}
        </>
      )}

      {view === "recipes" && renderRecipes()}

      {sheet?.type === "dish" && (
        <DishSheet
          homeId={homeId}
          setup={setup}
          people={people}
          dish={sheet.dish}
          defaults={sheet.defaults}
          recipes={recipes}
          isOnline={isOnline}
          onClose={close}
          onCreateRecipe={() => setSheet({ type: "newRecipe", returnTo: sheet })}
          onOpenRecipe={(recipeId) => setSheet({ type: "recipe", recipeId, dish: sheet.dish?.recipe_id === recipeId ? sheet.dish : null })}
          onOpenSnapshot={() => setSheet({ type: "snapshot", dish: sheet.dish })}
        />
      )}
      {sheet?.type === "snapshot" && (
        <DishSnapshotSheet dishId={sheet.dish.id} onClose={() => setSheet({ type: "dish", dish: sheet.dish })} />
      )}
      {sheet?.type === "recipe" && (
        <RecipeSheet
          homeId={homeId}
          key={`${sheet.recipeId}-${sheet.dish?.id || ""}`}
          recipeId={sheet.recipeId}
          dishContext={dishContextFor(sheet.dish)}
          isOnline={isOnline}
          onClose={close}
          onPlan={(recipe) => { setView("day"); addDish(date, mealTypes.find((type) => type.active)?.id, { kind: "RECIPE", recipe_id: recipe.id }); }}
          onShop={(recipe, servings) => setSheet({ type: "shopping", scope: { type: "recipe", recipeId: recipe.id, servings, name: recipe.name, defaultListTitle: recipe.name } })}
          onUseVariantInDish={sheet.dish ? async (variantId) => {
            try {
              const response = await updateDish(sheet.dish.id, { kind: "RECIPE", recipe_id: variantId });
              toast.success("El plato usa ahora esta variante");
              queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
              setSheet({ type: "recipe", recipeId: variantId, dish: { ...sheet.dish, ...response.dish } });
            } catch (error) {
              toast.error(errorMessage(error));
            }
          } : undefined}
        />
      )}
      {sheet?.type === "newRecipe" && (
        <RecipeSheet
          homeId={homeId}
          recipeId={null}
          isOnline={isOnline}
          onClose={() => setSheet(sheet.returnTo || null)}
          onCreated={(recipe) => {
            if (sheet.returnTo) {
              const back = sheet.returnTo;
              setSheet(back.dish
                ? { ...back, dish: { ...back.dish, kind: "RECIPE", recipe_id: recipe.id, recipe } }
                : { ...back, defaults: { ...back.defaults, kind: "RECIPE", recipe_id: recipe.id, recipe } });
            } else {
              setSheet({ type: "recipe", recipeId: recipe.id });
            }
          }}
        />
      )}
      {sheet?.type === "menuImport" && (
        <MenuImportSheet
          homeId={homeId}
          initialWeek={weekStart}
          mealTypes={mealTypes}
          householdSize={householdSize}
          recipes={recipes}
          preferences={setup.preferences || ""}
          isOnline={isOnline}
          onClose={close}
          onImported={(start) => setSelectedDate((current) => (weekStartIso(current || today) === start ? current : start))}
        />
      )}
      {sheet?.type === "import" && <RecipeImportSheet homeId={homeId} isOnline={isOnline} limits={setup.limits} onClose={close} />}
      {sheet?.type === "shopping" && (
        <ShoppingSheet
          homeId={homeId}
          scope={sheet.scope}
          isOnline={isOnline}
          onClose={close}
          onOpenList={(listId) => toast((item) => (
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              Lista actualizada
              <button type="button" className="mn-link" onClick={() => { toast.dismiss(item.id); navigate(`/hogar/${homeId}/${listId}/add`); }}>Ver lista</button>
            </span>
          ), { duration: 6000 })}
        />
      )}
      {sheet?.type === "exportRecipes" && (
        <RecipesExportSheet
          homeId={homeId}
          mealTypes={mealTypes}
          householdSize={householdSize}
          preferences={setup.preferences || ""}
          isOnline={isOnline}
          onClose={close}
          onOpenMenuImport={() => { setView("week"); openMenuImport(); }}
        />
      )}
      {sheet?.type === "settings" && <SettingsSheet homeId={homeId} setup={setup} people={people} isOnline={isOnline} onClose={close} />}

      {confirmCopy && (
        <ModalFrame
          title="Copiar semana"
          onClose={() => setConfirmCopy(null)}
          className="notapp-confirm"
          busy={copyMutation.isPending}
          footer={<>
            <button type="button" className="mn-secondary" onClick={() => setConfirmCopy(null)} disabled={copyMutation.isPending}>Cancelar</button>
            <button type="button" className="mn-primary" onClick={() => copyMutation.mutate(confirmCopy)} disabled={copyMutation.isPending}>{copyMutation.isPending ? "Copiando…" : "Copiar"}</button>
          </>}
        >
          <p>Se copiarán los platos de la semana del {weekRangeLabel(confirmCopy.from)} a la del {weekRangeLabel(confirmCopy.to)}. Se añaden a lo que ya haya; no se borra nada.</p>
        </ModalFrame>
      )}
    </div>
  );
}
