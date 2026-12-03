import test from "node:test";
import assert from "node:assert/strict";
import {
  addDaysIso, describeAmount, dishMatchesPerson, dishServings, parseQuantityInput, slotsForDay, weekStartIso,
} from "../src/components/Menu/menuUtils.js";

test("la semana empieza en lunes", () => {
  assert.equal(weekStartIso("2026-11-26"), "2026-11-23");
  assert.equal(weekStartIso("2026-11-29"), "2026-11-23");
  assert.equal(weekStartIso("2026-11-30"), "2026-11-30");
  assert.equal(addDaysIso("2026-12-31", 1), "2027-01-01");
});

test("raciones de un plato", () => {
  assert.equal(dishServings({ user_ids: [], diner_ids: [], guests: 0, extra_servings: 0 }, 3), 3);
  assert.equal(dishServings({ user_ids: ["a"], diner_ids: [], guests: 1, extra_servings: 2 }, 3), 4);
  // Solo invitados: no se suma el hogar.
  assert.equal(dishServings({ user_ids: [], diner_ids: [], guests: 2, extra_servings: 0 }, 3), 2);
});

test("filtro por persona: sin nadie asignado cuenta como todo el hogar", () => {
  assert.equal(dishMatchesPerson({ user_ids: [], diner_ids: [] }, "u:1"), true);
  assert.equal(dishMatchesPerson({ user_ids: ["2"], diner_ids: [] }, "u:1"), false);
  assert.equal(dishMatchesPerson({ user_ids: [], diner_ids: ["1"] }, "d:1"), true);
});

test("cantidades escaladas", () => {
  assert.equal(describeAmount(300, "G", 2), "600 g");
  assert.equal(describeAmount(600, "G", 2), "1,2 kg");
  assert.equal(describeAmount(1, "CUCHARADA", 1.5), "1 ½ cucharadas");
  assert.equal(describeAmount(null, "AL_GUSTO"), "al gusto");
  assert.equal(parseQuantityInput("1,5"), 1.5);
  assert.equal(parseQuantityInput("1/2"), 0.5);
  assert.ok(Number.isNaN(parseQuantityInput("mucho")));
});

test("tipos de comida que se ven un día", () => {
  const types = [
    { id: "a", name: "Comida", active: true },
    { id: "b", name: "Merienda", active: false },
  ];
  const hidden = [{ id: "c", name: "Recena", active: false, deleted_at: "x" }];
  const dishes = [{ id: "1", date: "2026-11-26", meal_type_id: "c", position: 0 }];
  assert.deepEqual(slotsForDay(types, hidden, dishes, "2026-11-26").map((slot) => slot.type.id), ["a", "c"]);
  assert.deepEqual(slotsForDay(types, hidden, dishes, "2026-11-27").map((slot) => slot.type.id), ["a"]);
});

test("resumen de un plato sin receta con táperes", async () => {
  const { dishSummary } = await import("../src/components/Menu/menuUtils.js");
  assert.equal(dishSummary({ kind: "FREE", extra_servings: 3 }, 2), "3 táperes");
  assert.equal(dishSummary({ kind: "FREE", extra_servings: 0 }, 2), "");
});

test("la procedencia de una receta solo se guarda si es una web", async () => {
  const { sourceUrl } = await import("../src/components/Menu/menuUtils.js");
  assert.equal(sourceUrl("https://ejemplo.com/receta"), "https://ejemplo.com/receta");
  assert.equal(sourceUrl("www.ejemplo.com/receta"), "https://www.ejemplo.com/receta");
  assert.equal(sourceUrl("ChatGPT"), null);
  assert.equal(sourceUrl("la abuela"), null);
  assert.equal(sourceUrl("javascript:alert(1)"), null);
  assert.equal(sourceUrl(""), null);
});
