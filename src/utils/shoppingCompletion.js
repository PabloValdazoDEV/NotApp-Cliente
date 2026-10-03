import { getItemStatus, ITEM_STATUSES } from "./offlineShopping.js";

export const getShoppingQuantity = (row) => {
  const amount = Number(row?.quantity);
  return Number.isInteger(amount) && amount > 0 ? amount : 1;
};

export const getPurchasedQuantity = (row) => {
  const quantity = getShoppingQuantity(row);
  // Older lists can have check_take=true without a purchased_quantity value.
  if (getItemStatus(row || {}) === ITEM_STATUSES.FOUND) return quantity;
  return Math.max(0, Math.min(quantity, Number(row?.purchased_quantity) || 0));
};

export const getRemainingQuantity = (row) =>
  Math.max(0, getShoppingQuantity(row) - getPurchasedQuantity(row));

export const getShoppingSummary = (rows = []) =>
  rows.reduce((summary, row) => {
    const quantity = getShoppingQuantity(row);
    const purchased = getPurchasedQuantity(row);
    const remaining = quantity - purchased;
    summary.total += quantity;
    summary.purchased += purchased;
    if (getItemStatus(row) === ITEM_STATUSES.NOT_FOUND) summary.missing += remaining;
    if (getItemStatus(row) === ITEM_STATUSES.PENDING) summary.pending += remaining;
    return summary;
  }, { total: 0, purchased: 0, pending: 0, missing: 0 });

export const isShoppingComplete = (rows = []) =>
  rows.length > 0 && getShoppingSummary(rows).pending === 0;

export const getPendingShoppingItems = (rows = []) =>
  rows.filter((row) => getItemStatus(row) === ITEM_STATUSES.PENDING && getRemainingQuantity(row) > 0);

export const getPendingShoppingProductIds = (rows = []) =>
  [...new Set(getPendingShoppingItems(rows).map((row) => row.item_id || row.item?.id).filter(Boolean))];

export const getActiveCarryLists = (lists = [], sourceId, homeId) =>
  lists.filter((list) =>
    String(list.id) !== String(sourceId) &&
    String(list.home_id) === String(homeId) &&
    !list.archived && !list.listCheck &&
    (list.itemsList || []).some((row) =>
      getItemStatus(row) === ITEM_STATUSES.PENDING && getRemainingQuantity(row) > 0
    )
  );

export const getMissingShoppingItems = (rows = []) =>
  rows.filter((row) => getItemStatus(row) === ITEM_STATUSES.NOT_FOUND && getRemainingQuantity(row) > 0);

export const normalizeShoppingSearch = (value = "") =>
  String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("es");

export const getProductImageUrl = (product, width = 900) => {
  if (!product?.image) return "";
  if (/^(https?:|data:|blob:)/i.test(product.image)) return product.image;
  return `https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_${width}/${product.image}`;
};


const isOlder = (incoming, current) => {
  const nextTime = Date.parse(incoming?.updatedAt || "");
  const currentTime = Date.parse(current?.updatedAt || "");
  return Number.isFinite(nextTime) && Number.isFinite(currentTime) && nextTime < currentTime;
};

export const reconcileShoppingItem = (current, incoming) => {
  if (!current) return incoming;
  const row = isOlder(incoming, current) ? current : { ...current, ...incoming };
  const item = isOlder(incoming.item, current.item)
    ? current.item
    : incoming.item ? { ...current.item, ...incoming.item } : current.item;
  return { ...row, item };
};
