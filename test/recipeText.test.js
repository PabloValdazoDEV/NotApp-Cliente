import test from "node:test";
import assert from "node:assert/strict";
import { buildMenuPrompt, recipeToImportText, recipeToWhatsApp, recipesToImportText, whatsAppUrl } from "../src/components/Menu/v2/recipeText.js";

const recipe = {
  name: "Pollo al curry",
  servings: 4,
  prep_minutes: 45,
  difficulty: "Fácil",
  tags: ["Táper"],
  utensils: ["Sartén grande", "Tabla de cortar"],
  ingredients: [
    { name: "Contramuslo de pollo", quantity: 600, unit: "G" },
    { name: "Ajo", quantity: 2, unit: "DIENTE" },
    { name: "Sal", quantity: null, unit: "AL_GUSTO" },
  ],
  steps: ["Dora el pollo.", "Añade el curry."],
  notes: "Mejor de un día para otro.",
  source: "https://ejemplo.com/curry",
};

test("exportar para ChatGPT usa el formato de importar y escala las cantidades", () => {
  const text = recipeToImportText(recipe, 2);
  assert.ok(text.startsWith("RECETA: Pollo al curry\nRACIONES: 2"));
  assert.ok(text.includes("UTENSILIOS: Sartén grande, Tabla de cortar"));
  assert.ok(text.includes("- Contramuslo de pollo | 300 | g"));
  assert.ok(text.includes("- Ajo | 1 | diente"));
  assert.ok(text.includes("- Sal | al gusto"));
  assert.ok(text.includes("PASOS:\n1. Dora el pollo.\n2. Añade el curry."));
});

test("WhatsApp: legible, con negritas y enlace de origen", () => {
  const text = recipeToWhatsApp(recipe, 4);
  assert.ok(text.startsWith("*Pollo al curry*\nPara 4 personas · 45 min · Fácil"));
  assert.ok(text.includes("• Contramuslo de pollo: 600 g"));
  assert.ok(text.includes("*Utensilios*\nSartén grande, Tabla de cortar"));
  assert.ok(text.endsWith("https://ejemplo.com/curry"));
  assert.ok(whatsAppUrl("a b").startsWith("https://wa.me/?text=a%20b"));
});

test("WhatsApp no muestra procedencias que no son una web", () => {
  assert.ok(!recipeToWhatsApp({ ...recipe, source: "ChatGPT" }, 4).includes("ChatGPT"));
});

test("exportación masiva para que una IA haga el menú", () => {
  const prompt = buildMenuPrompt({
    mealTypes: [{ name: "Comida", active: true }, { name: "Cena", active: true }],
    householdSize: 3,
    withRecipes: true,
    fullRecipes: [recipe, { ...recipe, name: "Lentejas" }],
  });
  assert.ok(prompt.includes("En casa somos 3 personas"));
  assert.ok(prompt.includes("Estas son mis 2 recetas guardadas"));
  assert.ok(prompt.includes("RECETA: Lentejas"));
  assert.ok(prompt.includes("UTENSILIOS:"));
  assert.ok(prompt.trimEnd().endsWith("Lo que quiero para la semana:"));
  assert.equal(recipesToImportText([recipe, recipe]).split("RECETA:").length, 3);
});

test("el prompt para la IA incluye preferencias y lo comido estos días", async () => {
  const { buildMenuPrompt: build, recentDishesText } = await import("../src/components/Menu/v2/recipeText.js");
  const recent = [
    { date: "2026-11-30", meal: "Comida", title: "Lentejas" },
    { date: "2026-11-30", meal: "Cena", title: "Tortilla" },
    { date: "2026-12-01", meal: "Comida", title: "Paella" },
  ];
  assert.equal(recentDishesText(recent), "- Lunes 30: Lentejas (Comida), Tortilla (Cena)\n- Martes 1: Paella (Comida)");
  const prompt = build({
    mealTypes: [{ name: "Comida", active: true }],
    householdSize: 2,
    withRecipes: false,
    preferences: "  Sin picante  ",
    recentDishes: recent,
  });
  assert.ok(prompt.includes("Preferencias de casa (tenlas siempre en cuenta):\nSin picante"));
  assert.ok(prompt.includes("no lo repitas"));
  assert.ok(prompt.indexOf("Sin picante") < prompt.indexOf("Lo que quiero para la semana"));
  const plain = build({ mealTypes: [{ name: "Comida", active: true }], householdSize: 2, withRecipes: false });
  assert.ok(!plain.includes("Preferencias de casa") && !plain.includes("no lo repitas"));
});

test("exportar sin cambiar raciones mantiene las cantidades exactas y los pasos de varias líneas", async () => {
  const { recipeToImportText: toText } = await import("../src/components/Menu/v2/recipeText.js");
  const bread = {
    name: "Pan", servings: 4,
    ingredients: [{ name: "Levadura", quantity: 12, unit: "G" }, { name: "Harina", quantity: 0.333, unit: "KG" }, { name: "Agua", quantity: 33, unit: "ML" }],
    steps: ["Amasa 10 minutos.\nRaciones: deja reposar 1 hora."],
    notes: "Primera línea\nSegunda línea",
  };
  const text = toText(bread, 4);
  assert.ok(text.includes("- Levadura | 12 | g"));
  assert.ok(text.includes("- Harina | 0,333 | kg"));
  assert.ok(text.includes("- Agua | 33 | ml"));
  assert.ok(text.includes("1. Amasa 10 minutos.\n   Raciones: deja reposar 1 hora."));
  assert.ok(text.endsWith("NOTAS: Primera línea\nSegunda línea"));
  assert.ok(toText(bread, 8).includes("- Levadura | 24 | g"));
});
