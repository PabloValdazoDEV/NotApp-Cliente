import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

const storageValues = new Map();

const storage = {
  get length() {
    return storageValues.size;
  },
  getItem(key) {
    return storageValues.get(key) ?? null;
  },
  setItem(key, value) {
    storageValues.set(key, value);
  },
  removeItem(key) {
    storageValues.delete(key);
  },
  key(index) {
    return [...storageValues.keys()][index] ?? null;
  },
};

globalThis.window = { localStorage: storage };

const {
  clearOfflineData,
  readLastUser,
  readOfflineCache,
  writeLastUser,
  writeOfflineCache,
} = await import("../src/utils/offlineStorage.js");

beforeEach(() => storageValues.clear());
afterEach(() => storageValues.clear());

describe("offline storage", () => {
  it("separa los datos de usuarios distintos", () => {
    writeOfflineCache("user-a", "pending-actions", [{ id: "a" }]);
    writeOfflineCache("user-b", "pending-actions", [{ id: "b" }]);

    assert.deepEqual(readOfflineCache("user-a", "pending-actions"), [
      { id: "a" },
    ]);
    assert.deepEqual(readOfflineCache("user-b", "pending-actions"), [
      { id: "b" },
    ]);
  });

  it("elimina los datos del usuario sin tocar los de otro", () => {
    writeOfflineCache("user-a", "homes", [{ id: "home-a" }]);
    writeOfflineCache("user-b", "homes", [{ id: "home-b" }]);
    writeLastUser({ id: "user-a" });

    clearOfflineData("user-a");

    assert.equal(readOfflineCache("user-a", "homes"), null);
    assert.deepEqual(readOfflineCache("user-b", "homes"), [{ id: "home-b" }]);
    assert.equal(readLastUser(), null);
  });

  it("guarda y recupera el último usuario", () => {
    const currentUser = { id: "user-a", name: "Pablo" };

    writeLastUser(currentUser);

    assert.deepEqual(readLastUser(), currentUser);
  });
});
