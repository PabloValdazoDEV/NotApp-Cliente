import test from "node:test";
import assert from "node:assert/strict";
import { moveHomeInGroup, readHomeOrder, saveHomeOrder, sortHomes } from "../src/utils/homeOrder.js";

const homes = [
  { id: "n-z", name: "Zaragoza", is_favorite: false },
  { id: "f-z", name: "Zaragoza", is_favorite: true },
  { id: "n-a", name: "Almería", is_favorite: false },
  { id: "f-a", name: "Almería", is_favorite: true },
];
const ids = (rows) => rows.map((row) => row.id);

test("Favorites remain above all normal homes with or without a stored order", () => {
  assert.deepEqual(ids(sortHomes(homes)), ["f-a", "f-z", "n-a", "n-z"]);
  assert.deepEqual(ids(sortHomes(homes, ["n-z", "f-z", "n-a", "f-a"])), ["f-z", "f-a", "n-z", "n-a"]);
});
test("Moving inside either group does not mutate home records or the input array", () => {
  const before = structuredClone(homes);
  const rows = sortHomes(homes);
  const moved = moveHomeInGroup(rows, "f-a", "f-z", true);
  assert.deepEqual(ids(moved), ["f-z", "f-a", "n-a", "n-z"]);
  assert.deepEqual(ids(moveHomeInGroup(moved, "n-z", "n-a")), ["f-z", "f-a", "n-z", "n-a"]);
  assert.deepEqual(homes, before);
});
test("Cross-group and missing-home moves are rejected without changing anything", () => {
  assert.equal(moveHomeInGroup(homes, "n-z", "f-a"), null);
  assert.equal(moveHomeInGroup(homes, "f-z", "n-a", true), null);
  assert.equal(moveHomeInGroup(homes, "missing", "f-z"), null);
  assert.equal(moveHomeInGroup(homes, "f-z", "f-z"), null);
});
test("Changing favorite status still obeys group hierarchy after a manual reorder", () => {
  const changed = homes.map((home) => home.id === "n-z" ? { ...home, is_favorite: true } : home);
  assert.deepEqual(ids(sortHomes(changed, ["n-a", "f-z", "n-z", "f-a"])), ["f-z", "n-z", "f-a", "n-a"]);
});
test("Stored order survives reload, stays per account, and tolerates removed or new homes", () => {
  const map = new Map();
  const storage = { getItem: (key) => map.get(key), setItem: (key, value) => map.set(key, value) };
  assert.equal(saveHomeOrder("user-a", ["n-z", "f-z", "n-a", "f-a"], storage), true);
  assert.deepEqual(readHomeOrder("user-a", storage), ["n-z", "f-z", "n-a", "f-a"]);
  assert.deepEqual(readHomeOrder("user-b", storage), []);
  const changed = homes.filter((home) => home.id !== "f-z").concat({ id: "new", name: "Nuevo", is_favorite: true });
  assert.deepEqual(ids(sortHomes(changed, readHomeOrder("user-a", storage))), ["f-a", "new", "n-z", "n-a"]);
});
test("Unavailable or corrupt storage never prevents entering homes", () => {
  const denied = { getItem: () => { throw Error("denied"); }, setItem: () => { throw Error("denied"); } };
  assert.deepEqual(readHomeOrder("user", denied), []);
  assert.equal(saveHomeOrder("user", [], denied), false);
  assert.deepEqual(readHomeOrder("user", { getItem: () => "not-json" }), []);
  assert.deepEqual(readHomeOrder("user", { getItem: () => '["a","a",null,42,"b"]' }), ["a", "b"]);
});
