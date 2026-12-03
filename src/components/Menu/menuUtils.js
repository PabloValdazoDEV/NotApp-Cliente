// Utilidades puras del menú (sin React) para poder probarlas con node --test.

export const DISH_KINDS = [
  { value: "RECIPE", label: "Receta", help: "Hay que cocinarla: suma sus ingredientes a la compra." },
  { value: "FREE", label: "Sin receta", help: "Hay que prepararlo, pero no suma nada a la compra. Puedes guardar táperes." },
  { value: "LEFTOVER", label: "Sobras", help: "No se cocina: se come un táper que guardaste. No suma nada a la compra." },
  { value: "OUT", label: "Fuera", help: "No se come en casa. No suma nada a la compra." },
];

export const KIND_BADGES = {
  RECIPE: { label: "Receta", className: "is-recipe" },
  FREE: { label: "Sin receta", className: "is-free" },
  LEFTOVER: { label: "Sobras", className: "is-leftover" },
  OUT: { label: "Fuera", className: "is-out" },
};

export const UNIT_OPTIONS = [
  { value: "G", label: "g" },
  { value: "KG", label: "kg" },
  { value: "ML", label: "ml" },
  { value: "L", label: "l" },
  { value: "UD", label: "ud" },
  { value: "DIENTE", label: "diente", plural: "dientes" },
  { value: "CUCHARADA", label: "cucharada", plural: "cucharadas" },
  { value: "CUCHARADITA", label: "cucharadita", plural: "cucharaditas" },
  { value: "PIZCA", label: "pizca", plural: "pizcas" },
  { value: "RODAJA", label: "rodaja", plural: "rodajas" },
  { value: "HOJA", label: "hoja", plural: "hojas" },
  { value: "RAMA", label: "rama", plural: "ramas" },
  { value: "CHORRITO", label: "chorrito", plural: "chorritos" },
  { value: "PUNADO", label: "puñado", plural: "puñados" },
  { value: "LATA", label: "lata", plural: "latas" },
  { value: "PAQUETE", label: "paquete", plural: "paquetes" },
  { value: "BOTE", label: "bote", plural: "botes" },
  { value: "SOBRE", label: "sobre", plural: "sobres" },
  { value: "AL_GUSTO", label: "al gusto" },
];
const UNIT_BY_VALUE = Object.fromEntries(UNIT_OPTIONS.map((unit) => [unit.value, unit]));

const PANTRY_WORDS = new Set(["sal", "aceite", "pimienta", "agua", "vinagre", "oregano", "comino", "pimenton", "curry", "canela", "laurel", "especia", "especias", "tomillo", "romero", "azafran", "colorante", "cayena"]);

export const isLikelyPantry = (name = "") =>
  String(name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9ñ]+/)
    .some((word) => PANTRY_WORDS.has(word));

// ---------------------------------------------------------------------------
// Fechas (siempre AAAA-MM-DD, a mediodía UTC para evitar saltos de horario)
// ---------------------------------------------------------------------------
const toDate = (iso) => new Date(`${iso}T12:00:00Z`);
export const addDaysIso = (iso, days) => {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
export const weekStartIso = (iso) => {
  const date = toDate(iso);
  const weekday = date.getUTCDay() || 7;
  return addDaysIso(iso, 1 - weekday);
};
export const weekDays = (startIso) => Array.from({ length: 7 }, (_, index) => addDaysIso(startIso, index));

const formatter = (options) => new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", ...options });
export const formatDay = (iso, options) => formatter(options).format(toDate(iso));
export const shortWeekday = (iso) => formatDay(iso, { weekday: "short" }).replace(".", "");
export const longDay = (iso) => formatDay(iso, { weekday: "long", day: "numeric", month: "long" });
export const weekRangeLabel = (startIso) => {
  const end = addDaysIso(startIso, 6);
  const sameMonth = startIso.slice(5, 7) === end.slice(5, 7);
  return sameMonth
    ? `${Number(startIso.slice(8))} – ${formatDay(end, { day: "numeric", month: "short" })}`
    : `${formatDay(startIso, { day: "numeric", month: "short" })} – ${formatDay(end, { day: "numeric", month: "short" })}`;
};
export const capitalize = (text = "") => text.charAt(0).toUpperCase() + text.slice(1);
// «1 ingrediente», «3 ingredientes».
export const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// ---------------------------------------------------------------------------
// Cantidades
// ---------------------------------------------------------------------------
export const formatAmount = (value) => {
  if (!Number.isFinite(value)) return "";
  const whole = Math.floor(value + 1e-9);
  const rest = value - whole;
  const quarter = Math.round(rest * 4) / 4;
  if (Math.abs(rest - quarter) < 0.02) {
    if (quarter === 0) return String(whole);
    if (quarter === 1) return String(whole + 1);
    const symbol = quarter === 0.25 ? "¼" : quarter === 0.5 ? "½" : "¾";
    return whole ? `${whole} ${symbol}` : symbol;
  }
  return (Math.round(value * 10) / 10).toString().replace(".", ",");
};

export const describeAmount = (quantity, unit, factor = 1) => {
  if (unit === "AL_GUSTO" || quantity === null || quantity === undefined || quantity === "") return "al gusto";
  const value = Number(quantity) * factor;
  if (unit === "G" || unit === "ML" || unit === "KG" || unit === "L") {
    const base = unit === "KG" || unit === "L" ? value * 1000 : value;
    const rounded = Math.round(base / 5) * 5 || Math.round(base);
    const big = unit === "G" || unit === "KG" ? "kg" : "l";
    const small = unit === "G" || unit === "KG" ? "g" : "ml";
    return rounded >= 1000 ? `${String(rounded / 1000).replace(".", ",")} ${big}` : `${rounded} ${small}`;
  }
  const def = UNIT_BY_VALUE[unit] || UNIT_BY_VALUE.UD;
  return `${formatAmount(value)} ${value > 1 && def.plural ? def.plural : def.label}`;
};

export const parseQuantityInput = (raw) => {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim().replace(",", ".");
  if (!text) return null;
  const symbols = { "½": 0.5, "¼": 0.25, "¾": 0.75 };
  if (symbols[text] !== undefined) return symbols[text];
  const fraction = text.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  const number = Number(text);
  return Number.isFinite(number) ? number : NaN;
};

// ---------------------------------------------------------------------------
// Personas
// ---------------------------------------------------------------------------
export const initials = (name = "") =>
  String(name).trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "?";

const PALETTE = [
  ["#dbe7fe", "#1d4ed8"], ["#d1f0dd", "#166534"], ["#ffe4c7", "#8a4300"], ["#ede4ff", "#5b21b6"],
  ["#fde2e7", "#9f1239"], ["#d6f3f5", "#0e6170"], ["#f1ecd8", "#6b5310"], ["#e7eaf0", "#334155"],
];
export const personColors = (id = "") => {
  let hash = 0;
  for (const char of String(id)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const [bg, fg] = PALETTE[hash % PALETTE.length];
  return { background: bg, color: fg };
};

// Lista plana de personas para chips y filtros.
export const buildPeople = (people, currentUserId) => {
  if (!people) return [];
  return [
    ...people.members.map((member) => ({
      key: `u:${member.id}`,
      id: member.id,
      type: "user",
      name: member.id === currentUserId ? "Tú" : member.name,
      fullName: member.name,
      sub: "Miembro",
      household: true,
    })),
    ...people.diners.map((diner) => ({
      key: `d:${diner.id}`,
      id: diner.id,
      type: "diner",
      name: diner.name,
      fullName: diner.name,
      sub: diner.kind === "GUEST" ? "Invitado" : "Sin cuenta",
      household: diner.kind !== "GUEST",
      groupId: diner.group_id,
    })),
  ];
};

export const dishPeopleKeys = (dish) => [
  ...(dish.user_ids || []).map((id) => `u:${id}`),
  ...(dish.diner_ids || []).map((id) => `d:${id}`),
];

// Un plato sin nadie asignado cuenta como "todo el hogar".
export const dishMatchesPerson = (dish, personKey) => {
  if (!personKey || personKey === "all") return true;
  const keys = dishPeopleKeys(dish);
  return keys.length === 0 || keys.includes(personKey);
};

export const dishServings = (dish, householdSize) => {
  const diners = (dish.user_ids?.length || 0) + (dish.diner_ids?.length || 0);
  const eaters = diners > 0 ? diners : dish.guests > 0 ? 0 : Math.max(1, householdSize);
  return Math.max(1, eaters + (dish.guests || 0) + (dish.extra_servings || 0));
};

export const dishSummary = (dish, householdSize) => {
  if (dish.kind === "RECIPE") {
    const servings = dishServings(dish, householdSize);
    const parts = [`${servings} ${servings === 1 ? "ración" : "raciones"}`];
    if (dish.extra_servings) parts.push(`${dish.extra_servings} ${dish.extra_servings === 1 ? "táper" : "táperes"}`);
    return parts.join(" · ");
  }
  if (dish.kind === "FREE" && dish.extra_servings) {
    return `${dish.extra_servings} ${dish.extra_servings === 1 ? "táper" : "táperes"}`;
  }
  if (dish.kind === "LEFTOVER" && dish.leftover_of) {
    return `táper del ${formatDay(dish.leftover_of.date, { weekday: "long", day: "numeric" })}`;
  }
  return "";
};

// Qué tipos de comida se muestran un día: los activos y cualquiera que
// tenga platos ese día (aunque esté desactivado u oculto).
export const slotsForDay = (mealTypes, hiddenTypes, dishes, date) => {
  const dayDishes = dishes.filter((dish) => dish.date === date);
  const all = [...mealTypes, ...hiddenTypes.filter((type) => !mealTypes.some((t) => t.id === type.id))];
  return all
    .map((type) => ({
      type,
      dishes: dayDishes.filter((dish) => dish.meal_type_id === type.id).sort((a, b) => a.position - b.position),
    }))
    .filter(({ type, dishes: list }) => (type.active && !type.deleted_at) || list.length > 0);
};

// Solo se guarda la procedencia si es una web (enlace a la receta original).
export const sourceUrl = (value = "") => {
  const text = String(value || "").trim();
  if (!text) return null;
  const withProtocol = /^www\./i.test(text) ? `https://${text}` : text;
  try {
    const url = new URL(withProtocol);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};
