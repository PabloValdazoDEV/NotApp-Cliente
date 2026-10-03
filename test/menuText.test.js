import test from "node:test";
import assert from "node:assert/strict";
import { buildMenuPrompt, buildMenuSample, getMadridTodayIso, getMenuWeekStartIso, getMenuWeekStarts, readMenuPeriod, setMenuPeriod } from "../src/utils/menuText.js";

test("Madrid's date and Monday are correct across the Sunday boundary and DST", () => {
  assert.equal(getMadridTodayIso(new Date("2026-10-04T22:05:00Z")), "2026-10-05");
  assert.equal(getMenuWeekStartIso(getMadridTodayIso(new Date("2026-10-04T22:05:00Z"))), "2026-10-05");
  assert.equal(getMadridTodayIso(new Date("2026-10-25T23:05:00Z")), "2026-10-26");
});
test("Server week dates take precedence and invalid dates stay invalid", () => {
  assert.deepEqual(getMenuWeekStarts([{ weekStart: "2026-11-02" }, { weekStart: "2026-11-09" }]), ["2026-11-02", "2026-11-09"]);
  assert.equal(getMenuWeekStartIso("2026-02-30"), "");
  assert.equal(readMenuPeriod("DIA: 2026-02-30\nCOMIDA: Arroz"), null);
});
test("Pasted headers, Markdown and Sunday week dates synchronize controls", () => {
  assert.deepEqual(readMenuPeriod("Aquí va el menú:\n```text\n## SEMANA: 2026-10-04\nLUNES\nCOMIDA: Arroz"), { mode: "week", date: "2026-09-28" });
  assert.deepEqual(readMenuPeriod("# DÍA: 2026-10-04\nCOMIDA: Arroz"), { mode: "day", date: "2026-10-04" });
});
test("Changing controls preserves every meal and note in the user's text", () => {
  const text = "Introducción\n```text\nSEMANA: 2026-09-28\nLUNES\nCOMIDA: Arroz | NOTAS: Sin sal\nCENA: Tortilla\nNOTAS CENA: Dos huevos\n```";
  const changed = setMenuPeriod(text, "week", "2026-10-05");
  assert.equal(changed, text.replace("2026-09-28", "2026-10-05"));
  assert.equal(setMenuPeriod("COMIDA: Arroz\nCENA: Tortilla", "day", "2026-10-04"), "DIA: 2026-10-04\n\nCOMIDA: Arroz\nCENA: Tortilla");
});
test("Editable examples and copied prompts retain all original meal and note fields", () => {
  const week = buildMenuSample("week", "2026-09-28", true);
  assert.equal((week.match(/NOTAS COMIDA:/g) || []).length, 7);
  assert.equal((week.match(/NOTAS CENA:/g) || []).length, 7);
  const day = buildMenuPrompt("Casa QA", "day", "2026-10-04");
  assert.ok(day.includes("Casa QA"));
  assert.ok(day.includes("DIA: 2026-10-04"));
  assert.ok(day.includes("NOTAS COMIDA:"));
  assert.ok(day.includes("NOTAS CENA:"));
});
