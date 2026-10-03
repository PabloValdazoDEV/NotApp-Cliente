const orderKey = (userId) => `notapp:home-order:${userId}`;

export const readHomeOrder = (userId, storage) => {
  if (!userId) return [];
  try {
    const saved = JSON.parse((storage || globalThis.localStorage)?.getItem(orderKey(userId)) || "[]");
    return Array.isArray(saved) ? [...new Set(saved.filter((id) => typeof id === "string"))] : [];
  } catch {
    return [];
  }
};

export const saveHomeOrder = (userId, ids, storage) => {
  if (!userId) return false;
  try {
    const availableStorage = storage || globalThis.localStorage;
    availableStorage?.setItem(orderKey(userId), JSON.stringify(ids));
    return Boolean(availableStorage);
  } catch {
    return false;
  }
};

export const sortHomes = (homes, ids = []) => {
  const positions = new Map(ids.map((id, index) => [id, index]));
  return [...(Array.isArray(homes) ? homes : [])].sort((a, b) => {
    if (Boolean(a.is_favorite) !== Boolean(b.is_favorite)) return a.is_favorite ? -1 : 1;
    const positionA = positions.get(a.id) ?? Infinity;
    const positionB = positions.get(b.id) ?? Infinity;
    if (positionA !== positionB) return positionA - positionB;
    return String(a.name || "").localeCompare(String(b.name || ""), "es");
  });
};

export const moveHomeInGroup = (homes, sourceId, targetId, after = false) => {
  const source = homes.find((home) => home.id === sourceId);
  const target = homes.find((home) => home.id === targetId);
  if (!source || !target || sourceId === targetId || Boolean(source.is_favorite) !== Boolean(target.is_favorite)) return null;
  const ordered = homes.filter((home) => home.id !== sourceId);
  const position = ordered.findIndex((home) => home.id === targetId);
  ordered.splice(position + (after ? 1 : 0), 0, source);
  return ordered;
};
