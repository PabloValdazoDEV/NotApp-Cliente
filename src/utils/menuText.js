const weekdays = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO", "DOMINGO"];
const headerPattern = /(^|\n)([ \t]*(?:#{1,6}[ \t]*)?)(SEMANA|D[IÍ]A)[ \t]*:[ \t]*(\d{4}-\d{2}-\d{2})/i;

export const getMadridTodayIso = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const value = (type) => parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
};

export const getMenuWeekStartIso = (dateIso) => {
  const date = new Date(`${dateIso}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateIso) return "";
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() - weekday + 1);
  return date.toISOString().slice(0, 10);
};

export const getMenuWeekStarts = (weeks = []) => {
  const supplied = weeks.map((week) => week.weekStart).filter((date) => getMenuWeekStartIso(date) === date);
  if (supplied.length) return supplied;
  const first = new Date(`${getMenuWeekStartIso(getMadridTodayIso())}T12:00:00Z`);
  return Array.from({ length: 4 }, (_, index) => new Date(first.getTime() + index * 7 * 86400000).toISOString().slice(0, 10));
};

export const readMenuPeriod = (text) => {
  const header = String(text).match(headerPattern);
  if (!header || !getMenuWeekStartIso(header[4])) return null;
  const mode = header[3].toUpperCase() === "SEMANA" ? "week" : "day";
  return { mode, date: mode === "week" ? getMenuWeekStartIso(header[4]) : header[4] };
};

export const setMenuPeriod = (text, mode, date) => {
  const header = `${mode === "week" ? "SEMANA" : "DIA"}: ${date}`;
  if (headerPattern.test(text)) return text.replace(headerPattern, (_match, prefix, spaces) => `${prefix}${spaces}${header}`);
  return `${header}\n\n${text}`;
};

export const buildMenuSample = (mode, date, example = false) => {
  if (mode === "day") return `DIA: ${date}\nCOMIDA: ${example ? "Arroz con verduras" : "Nombre del plato"}\nNOTAS COMIDA: ${example ? "Preparar una ración para mañana." : ""}\nCENA: ${example ? "Tortilla de patatas" : "Nombre del plato"}\nNOTAS CENA: ${example ? "Acompañar con una ensalada." : ""}`;
  const meals = ["Ensalada de garbanzos", "Pollo con arroz", "Lentejas con verduras", "Pescado al horno", "Pasta con verduras", "Arroz con verduras", "Pasta con tomate"];
  const dinners = ["Verduras al horno", "Sopa de verduras", "Ensalada de pasta", "Revuelto de champiñones", "Sándwich integral", "Tortilla de patatas", "Crema de verduras"];
  return `SEMANA: ${date}\n\n${weekdays.map((day, index) => `${day}\nCOMIDA: ${example ? meals[index] : index === 0 ? "Nombre del plato" : ""}\nNOTAS COMIDA: ${example && index === 5 ? "Preparar una ración para mañana." : ""}\nCENA: ${example ? dinners[index] : index === 0 ? "Nombre del plato" : ""}\nNOTAS CENA: ${example && index === 5 ? "Acompañar con una ensalada." : ""}`).join("\n\n")}`;
};

export const buildMenuPrompt = (homeName, mode, date) => [
  `Quiero crear un menú para ${homeName || "mi hogar"} en NotApp.`,
  "", "Respóndeme solo con un bloque de texto para copiar y pegar en NotApp.",
  "No añadas explicaciones antes ni después.", "", "```text",
  buildMenuSample(mode, date), "```", "", "Reglas:",
  "- Usa SEMANA: YYYY-MM-DD para una semana completa o DIA: YYYY-MM-DD para un solo día.",
  "- No escribas más de una semana cada vez.",
  "- Si no hay plato, deja el campo vacío o escribe No hay datos.",
  "- Usa COMIDA, NOTAS COMIDA, CENA y NOTAS CENA. Se admiten notas inline: COMIDA: Plato | NOTAS: Nota.",
  "- Al guardar se reemplaza el periodo entero; los días omitidos quedan vacíos.",
].join("\n");
