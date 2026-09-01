import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyPendingActionsToItems,
  createMutationId,
  getPurchasedState,
  ITEM_STATUSES,
} from "../src/utils/offlineShopping.js";

describe("offline shopping", () => {
  it("aplica solo las acciones pendientes del producto correspondiente", () => {
    const items = [
      { id: "item-list-a", purchased_quantity: 0, check_take: false },
      { id: "item-list-b", purchased_quantity: 1, check_take: false },
    ];

    const result = applyPendingActionsToItems(items, [
      {
        item_list_id: "item-list-a",
        status: ITEM_STATUSES.FOUND,
        purchased_quantity: 2,
      },
    ]);

    assert.deepEqual(result, [
      {
        id: "item-list-a",
        status: ITEM_STATUSES.FOUND,
        purchased_quantity: 2,
        check_take: true,
      },
      { id: "item-list-b", purchased_quantity: 1, check_take: false },
    ]);
  });

  it("calcula correctamente los estados de cantidad comprada", () => {
    assert.deepEqual(getPurchasedState(3, 3), {
      status: ITEM_STATUSES.FOUND,
      check_take: true,
    });
    assert.deepEqual(getPurchasedState(1, 3), {
      status: ITEM_STATUSES.PENDING,
      check_take: false,
    });
    assert.deepEqual(getPurchasedState(0, 3, ITEM_STATUSES.NOT_FOUND), {
      status: ITEM_STATUSES.NOT_FOUND,
      check_take: false,
    });
  });

  it("genera un identificador para cada cambio pendiente", () => {
    const firstId = createMutationId();
    const secondId = createMutationId();

    assert.equal(typeof firstId, "string");
    assert.notEqual(firstId.length, 0);
    assert.notEqual(firstId, secondId);
  });
});
