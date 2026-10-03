import test from "node:test";
import assert from "node:assert/strict";
import {
  getActiveCarryLists, getMissingShoppingItems, getPendingShoppingItems, getPendingShoppingProductIds, getPurchasedQuantity,
  getRemainingQuantity, getShoppingSummary, isShoppingComplete, normalizeShoppingSearch, reconcileShoppingItem,
} from "../src/utils/shoppingCompletion.js";

const row = (status, quantity = 1, purchased_quantity = 0, id = status) => ({ id, status, quantity, purchased_quantity, item_id: `product-${id}` });

test("a partial purchase records bought units and only the remainder as not bought", () => {
  const partial = row("NOT_FOUND", 3, 1);
  assert.equal(getPurchasedQuantity(partial), 1);
  assert.equal(getRemainingQuantity(partial), 2);
  assert.deepEqual(getShoppingSummary([partial]), { total: 3, purchased: 1, pending: 0, missing: 2 });
  assert.equal(isShoppingComplete([partial]), true);
});

test("a pending partial purchase keeps the shopping list active", () => {
  assert.equal(isShoppingComplete([row("PENDING", 3, 1)]), false);
  assert.deepEqual(getShoppingSummary([row("PENDING", 3, 1)]), { total: 3, purchased: 1, pending: 2, missing: 0 });
});

test("totals count units across all three states, independent of displayed filters", () => {
  const rows = [row("FOUND", 2, 2), row("PENDING", 4, 1), row("NOT_FOUND", 3, 1)];
  assert.deepEqual(getShoppingSummary(rows), { total: 9, purchased: 4, pending: 3, missing: 2 });
  assert.equal(isShoppingComplete(rows), false);
});

test("legacy check_take purchases remain bought even without a quantity counter", () => {
  const legacy = { id: "old", quantity: 2, check_take: true, purchased_quantity: 0 };
  assert.equal(getPurchasedQuantity(legacy), 2);
  assert.equal(getRemainingQuantity(legacy), 0);
  assert.equal(isShoppingComplete([legacy]), true);
});

test("an empty list is never a completed purchase", () => {
  assert.equal(isShoppingComplete([]), false);
  assert.deepEqual(getShoppingSummary([]), { total: 0, purchased: 0, pending: 0, missing: 0 });
});

test("only an active list from the same home is offered as a carry destination", () => {
  const list = (id, home_id = "home-a", itemsList = [row("PENDING")], extra = {}) => ({ id, home_id, itemsList, ...extra });
  const lists = [
    list("source"), list("active"), list("empty", "home-a", []),
    list("foreign", "home-b"), list("bought", "home-a", [row("FOUND", 2, 2)]),
    list("missing", "home-a", [row("NOT_FOUND", 2, 1)]),
    list("archived", "home-a", undefined, { archived: true }),
    list("closed", "home-a", undefined, { listCheck: true }),
    list("pending-zero", "home-a", [row("PENDING", 2, 2)]),
  ];
  assert.deepEqual(getActiveCarryLists(lists, "source", "home-a").map(({ id }) => id), ["active"]);
});

test("carry candidates contain only unresolved quantities from not-bought products", () => {
  const rows = [row("FOUND", 3, 3, "bought"), row("NOT_FOUND", 3, 1, "partial"), row("NOT_FOUND", 1, 0, "missing"), row("PENDING", 2, 0, "pending")];
  assert.deepEqual(getMissingShoppingItems(rows).map((item) => [item.id, getRemainingQuantity(item)]), [["partial", 2], ["missing", 1]]);
});

test("search finds accented names with an ordinary phone keyboard", () => {
  assert.equal(normalizeShoppingSearch("  CAFÉ  "), "cafe");
  assert.equal(normalizeShoppingSearch("Plátanos").includes("platano"), true);
});


test("adding and importing a product exclude only its active pending row", () => {
  const bought = { ...row("FOUND", 1, 1, "history"), item_id: "yogurt" };
  const missing = { ...row("NOT_FOUND", 2, 1, "partial"), item_id: "yogurt" };
  assert.deepEqual(getPendingShoppingItems([bought, missing]), []);
  assert.deepEqual(getPendingShoppingProductIds([bought, missing]), []);
  const active = { ...row("PENDING", 2, 0, "active"), item_id: "yogurt" };
  assert.deepEqual(getPendingShoppingItems([active, bought, missing]).map(({ id }) => id), ["active"]);
  assert.deepEqual(getPendingShoppingProductIds([active, bought, missing]), ["yogurt"]);
});


test("a delayed acknowledgement does not overwrite a newer shared purchase or edited product", () => {
  const current = { ...row("NOT_FOUND", 3, 1), updatedAt: "2026-10-04T01:00:02Z", item: { id: "milk", name: "Leche nueva", image: "new-photo", updatedAt: "2026-10-04T01:00:03Z" } };
  const oldAck = { ...row("FOUND", 3, 3), updatedAt: "2026-10-04T01:00:01Z", item: { id: "milk", name: "Leche antigua", image: "old-photo", updatedAt: "2026-10-04T01:00:01Z" } };
  const merged = reconcileShoppingItem(current, oldAck);
  assert.equal(merged.purchased_quantity, 1);
  assert.equal(merged.status, "NOT_FOUND");
  assert.equal(merged.item.image, "new-photo");
  assert.equal(merged.item.name, "Leche nueva");
  assert.equal(oldAck.status, "FOUND");
});

test("a newer quantity update can preserve product metadata edited more recently", () => {
  const current = { ...row("PENDING", 2), updatedAt: "2026-10-04T01:00:01Z", item: { id: "milk", name: "Leche", image: "new-photo", updatedAt: "2026-10-04T01:00:05Z" } };
  const update = { ...row("FOUND", 2, 2), updatedAt: "2026-10-04T01:00:02Z", item: { id: "milk", name: "Leche", image: "old-photo", updatedAt: "2026-10-04T01:00:01Z" } };
  const merged = reconcileShoppingItem(current, update);
  assert.equal(merged.status, "FOUND");
  assert.equal(merged.purchased_quantity, 2);
  assert.equal(merged.item.image, "new-photo");
});
