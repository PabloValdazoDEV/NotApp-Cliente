export const ITEM_STATUSES = {
  PENDING: "PENDING",
  FOUND: "FOUND",
  NOT_FOUND: "NOT_FOUND",
};

export const createMutationId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

export const getItemStatus = (item) =>
  item.status || (item.check_take ? ITEM_STATUSES.FOUND : ITEM_STATUSES.PENDING);

export const getPurchasedState = (
  purchasedQuantity,
  quantity,
  statusOverride
) => {
  if (purchasedQuantity >= quantity) {
    return {
      status: ITEM_STATUSES.FOUND,
      check_take: true,
    };
  }

  if (statusOverride === ITEM_STATUSES.NOT_FOUND) {
    return {
      status: ITEM_STATUSES.NOT_FOUND,
      check_take: false,
    };
  }

  return {
    status: ITEM_STATUSES.PENDING,
    check_take: false,
  };
};

export const applyPendingActionsToItems = (serverItems, pendingActions) => {
  if (!Array.isArray(serverItems) || pendingActions.length === 0) {
    return serverItems;
  }

  const actionsByItemId = new Map(
    pendingActions.map((action) => [action.item_list_id, action])
  );

  return serverItems.map((item) => {
    const pendingAction = actionsByItemId.get(item.id);
    if (!pendingAction) return item;

    const status =
      pendingAction.status ||
      (pendingAction.check_take ? ITEM_STATUSES.FOUND : ITEM_STATUSES.PENDING);

    return {
      ...item,
      status,
      purchased_quantity: pendingAction.purchased_quantity,
      check_take: status === ITEM_STATUSES.FOUND,
    };
  });
};
