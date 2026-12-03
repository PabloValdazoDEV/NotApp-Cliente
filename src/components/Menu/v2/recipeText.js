// Textos para exportar e importar recetas y menús (sin React, se prueban con node --test).
import { UNIT_OPTIONS, capitalize, describeAmount, formatDay, sourceUrl } from "../menuUtils.js";

export const RECIPE_FORMAT = `RECETA: Lentejas con verduras
RACIONES: 4
TIEMPO: 45
DIFICULTAD: Fácil
ETIQUETAS: Táper, Congelable
UTENSILIOS: Olla, Tabla de cortar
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

const RECIPE_RULES = [
  "- Ingredientes con el formato «Nombre | cantidad | unidad».",
  `- Unidades permitidas: ${RECIPE_UNITS}.`,
  "- TIEMPO en minutos, solo el número. DIFICULTAD: Fácil, Media o Difícil.",
  "- UTENSILIOS: los utensilios que recomiendas para hacerla (olla, sartén, horno, batidora…), separados por comas.",
  "- Nombres de ingredientes cortos y genéricos (como aparecerían en una lista de la compra).",
];

export const buildRecipePrompt = () => [
  "Quiero guardar recetas en mi app NotApp. Escríbemelas EXACTAMENTE con este formato, dentro de un bloque de texto, sin explicaciones:",
  "",
  "```text",
  RECIPE_FORMAT,
  "```",
  "",
  "Reglas:",
  "- Una línea «RECETA:» por cada receta. Puedes poner varias seguidas (máximo 20).",
  ...RECIPE_RULES,
  "",
  "Las recetas que quiero son: ",
].join("\n");

// ---------------------------------------------------------------------------
// Una receta como texto
// ---------------------------------------------------------------------------
const UNIT_LABEL = Object.fromEntries(UNIT_OPTIONS.map((unit) => [unit.value, unit.label]));

// Sin cambiar raciones, la cantidad exacta (para no alterar la receta al
// volver a importarla). Escalada, se redondea solo lo justo.
const scaledNumber = (quantity, unit, factor) => {
  const value = Number(quantity) * factor;
  if (factor === 1) return String(Number(quantity)).replace(".", ",");
  const rounded = ["G", "ML"].includes(unit) && value >= 10
    ? Math.round(value)
    : ["KG", "L"].includes(unit) ? Math.round(value * 1000) / 1000 : Math.round(value * 100) / 100;
  return String(rounded).replace(".", ",");
};

// Un paso por línea; si tiene varias, las siguientes van con sangría y el
// importador las vuelve a unir al mismo paso.
const stepText = (text = "") => String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean).join("\n   ");

const scale = (recipe, servings) => {
  const base = Number(recipe.servings) || 1;
  const target = Number(servings) || base;
  return { factor: target / base, servings: target };
};

// Mismo formato que «Importar recetas»: se puede pegar en tu IA y volver a importar.
export const recipeToImportText = (recipe, servings) => {
  const { factor, servings: target } = scale(recipe, servings);
  const lines = [`RECETA: ${recipe.name}`, `RACIONES: ${target}`];
  if (recipe.prep_minutes) lines.push(`TIEMPO: ${recipe.prep_minutes}`);
  if (recipe.difficulty) lines.push(`DIFICULTAD: ${recipe.difficulty}`);
  if (recipe.tags?.length) lines.push(`ETIQUETAS: ${recipe.tags.join(", ")}`);
  if (recipe.utensils?.length) lines.push(`UTENSILIOS: ${recipe.utensils.join(", ")}`);
  lines.push("INGREDIENTES:");
  for (const ingredient of recipe.ingredients || []) {
    const noAmount = ingredient.unit === "AL_GUSTO" || ingredient.quantity === null || ingredient.quantity === undefined;
    lines.push(noAmount
      ? `- ${ingredient.name} | al gusto`
      : `- ${ingredient.name} | ${scaledNumber(ingredient.quantity, ingredient.unit, factor)} | ${UNIT_LABEL[ingredient.unit] || "ud"}`);
  }
  if (recipe.steps?.length) {
    lines.push("PASOS:");
    recipe.steps.forEach((step, index) => lines.push(`${index + 1}. ${stepText(step)}`));
  }
  if (recipe.notes) {
    // Las notas pueden ocupar varias líneas (el importador las junta de nuevo).
    const [first, ...rest] = String(recipe.notes).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (first) lines.push(`NOTAS: ${first}`, ...rest);
  }
  return lines.join("\n");
};

// Para enviar por WhatsApp: legible, con *negritas* de WhatsApp.
export const recipeToWhatsApp = (recipe, servings) => {
  const { factor, servings: target } = scale(recipe, servings);
  const meta = [`Para ${target} ${target === 1 ? "persona" : "personas"}`];
  if (recipe.prep_minutes) meta.push(`${recipe.prep_minutes} min`);
  if (recipe.difficulty) meta.push(recipe.difficulty);
  const lines = [`*${recipe.name}*`, meta.join(" · "), "", "*Ingredientes*"];
  for (const ingredient of recipe.ingredients || []) {
    lines.push(`• ${ingredient.name}: ${describeAmount(ingredient.quantity, ingredient.unit, factor)}`);
  }
  if (recipe.utensils?.length) lines.push("", "*Utensilios*", recipe.utensils.join(", "));
  if (recipe.steps?.length) {
    lines.push("", "*Preparación*");
    recipe.steps.forEach((step, index) => lines.push(`${index + 1}. ${step}`));
  }
  if (recipe.notes) lines.push("", `_${recipe.notes.trim()}_`);
  const url = sourceUrl(recipe.source);
  if (url) lines.push("", url);
  return lines.join("\n");
};

export const whatsAppUrl = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export const recipesToImportText = (recipes = []) =>
  recipes.map((recipe) => recipeToImportText(recipe, recipe.servings)).join("\n\n");

// ---------------------------------------------------------------------------
// Menú de la semana para una IA
// ---------------------------------------------------------------------------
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

export const buildMenuSample = (mealTypes) => {
  const meals = sampleMeals(mealTypes);
  return SAMPLE_DISHES.map((dishes, day) => [
    DAY_NAMES[day],
    ...meals.map((meal, index) => `${meal}: ${dishes[index] || dishes[0]}`),
  ].join("\n")).join("\n\n");
};

// fullRecipes: recetas completas del recetario para que la IA las conozca a fondo.
// Lo comido los últimos días, agrupado por día: «- Lunes 23: Lentejas (Comida), Tortilla (Cena)».
export const recentDishesText = (dishes = []) => {
  const byDay = new Map();
  for (const dish of dishes) {
    if (!dish?.title) continue;
    byDay.set(dish.date, [...(byDay.get(dish.date) || []), dish.meal ? `${dish.title} (${dish.meal})` : dish.title]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, titles]) => `- ${capitalize(formatDay(date, { weekday: "long", day: "numeric" }))}: ${titles.join(", ")}`)
    .join("\n");
};

// preferences: preferencias fijas del hogar; recentDishes: lo comido los últimos días.
export const buildMenuPrompt = ({ mealTypes, householdSize, recipes = [], withRecipes, fullRecipes = null, preferences = "", recentDishes = [] }) => {
  const names = mealTypes.filter((type) => type.active && !type.deleted_at).map((type) => type.name);
  const known = (fullRecipes || recipes).map((recipe) => recipe.name);
  const people = `${householdSize} ${householdSize === 1 ? "persona" : "personas"}`;
  const lines = [
    `Quiero planificar el menú de una semana en mi app NotApp. En casa somos ${people}.`,
    "Escríbemelo EXACTAMENTE con este formato, dentro de un bloque de texto, sin explicaciones:",
    "",
    "```text",
    buildMenuSample(mealTypes),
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
  if (known.length) {
    lines.push(fullRecipes
      ? "- Usa sobre todo mis recetas (están abajo) y escribe su nombre exactamente igual. Ten en cuenta el tiempo, las raciones y que haya variedad."
      : `- Si usas alguna de mis recetas, escribe su nombre exactamente igual: ${known.slice(0, 80).join(", ")}.`);
  }
  if (withRecipes) {
    lines.push(
      "",
      `Después del menú, en el mismo bloque, escribe la receta de cada plato nuevo${known.length ? " (no hace falta para mis recetas)" : ""}, para ${people}, con este formato:`,
      "",
      RECIPE_FORMAT,
      "",
      "- El nombre de la RECETA debe ser igual que en el menú.",
      ...RECIPE_RULES,
      "- No hace falta receta para «Fuera» ni para las sobras.",
    );
  }
  if (fullRecipes?.length) {
    lines.push(
      "",
      `Estas son mis ${fullRecipes.length} recetas guardadas (las cantidades son para las raciones que indica cada una):`,
      "",
      "```text",
      recipesToImportText(fullRecipes),
      "```",
    );
  }
  if (preferences?.trim()) {
    lines.push("", "Preferencias de casa (tenlas siempre en cuenta):", preferences.trim());
  }
  const recent = recentDishesText(recentDishes);
  if (recent) {
    lines.push("", "Lo que hemos comido estos últimos días (no lo repitas, salvo que te lo pida):", recent);
  }
  lines.push("", "Lo que quiero para la semana: ");
  return lines.join("\n");
};
