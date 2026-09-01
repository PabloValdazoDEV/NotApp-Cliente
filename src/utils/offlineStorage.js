const OFFLINE_STORAGE_PREFIX = "notapp:offline:v1:";
const LAST_USER_KEY = `${OFFLINE_STORAGE_PREFIX}last-user`;

const getStorage = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

const getScopedKey = (userId, scope) =>
  `${OFFLINE_STORAGE_PREFIX}user:${encodeURIComponent(String(userId))}:${scope}`;

const readJson = (key) => {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const value = storage.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

const writeJson = (key, value) => {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // La caché no debe romper la aplicación si el almacenamiento está lleno.
  }
};

export const readOfflineCache = (userId, scope) => {
  if (!userId || !scope) return null;
  return readJson(getScopedKey(userId, scope));
};

export const writeOfflineCache = (userId, scope, value) => {
  if (!userId || !scope || value === undefined) return;
  writeJson(getScopedKey(userId, scope), value);
};

export const readLastUser = () => readJson(LAST_USER_KEY);

export const writeLastUser = (value) => {
  if (value) writeJson(LAST_USER_KEY, value);
};

export const clearOfflineData = (userId) => {
  const storage = getStorage();
  if (!storage) return;

  const scopedPrefix = userId
    ? `${OFFLINE_STORAGE_PREFIX}user:${encodeURIComponent(String(userId))}:`
    : `${OFFLINE_STORAGE_PREFIX}user:`;

  try {
    const keysToRemove = [];

    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(scopedPrefix)) keysToRemove.push(key);
    }

    keysToRemove.forEach((key) => storage.removeItem(key));
    storage.removeItem(LAST_USER_KEY);

    // Limpia las claves usadas por la primera implementación offline.
    const legacyKeys = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (
        key === "notapp:listdo:pending-actions" ||
        key?.startsWith("notapp:listdo:items:")
      ) {
        legacyKeys.push(key);
      }
    }

    legacyKeys.forEach((key) => storage.removeItem(key));
  } catch {
    // Algunos navegadores pueden bloquear localStorage en modo privado.
  }
};
