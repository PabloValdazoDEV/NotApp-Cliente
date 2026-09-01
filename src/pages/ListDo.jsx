import { useNavigate, useParams } from "react-router";
import CardItemList from "../components/Cards/CardItemList";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import { getList, updateItemList } from "../api/list";
import { getSocketUrl } from "../api/socket";
import InputGeneral from "../components/Input/InputGeneral";
import ButtonSecondary from "../components/Buttons/ButtonSecondary";
import { IoArrowBack } from "react-icons/io5";
import { FaSlidersH } from "react-icons/fa";
import SelectSupermarket from "../components/Input/SelectSupermarket";
import { CATEGORY_LABELS } from "../constants/categories";
import { ListSkeleton } from "../components/Skeleton/Skeleton";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import ModalItemAdd from "../components/Modal/ModalItemAdd";
import ModalItem from "../components/Modal/ModalItem";
import { MdOutlineAddShoppingCart, MdRefresh } from "react-icons/md";
import { useAtomValue } from "jotai";
import { user } from "../store/userAtom";
import {
  readOfflineCache,
  writeOfflineCache,
} from "../utils/offlineStorage";
import {
  applyPendingActionsToItems,
  createMutationId,
  getPurchasedState,
  ITEM_STATUSES,
} from "../utils/offlineShopping";

const SOCKET_DOWN_REFRESH_MS = 6000;
const BACKGROUND_REFRESH_MS = 30000;

const readPendingActions = (userId) => {
  const cachedActions = readOfflineCache(userId, "pending-actions");
  return Array.isArray(cachedActions) ? cachedActions : [];
};

const savePendingActionsForList = (userId, listId, actions) => {
  const otherActions = readPendingActions(userId).filter(
    (action) => action.list_id !== listId
  );

  writeOfflineCache(userId, "pending-actions", [...otherActions, ...actions]);
};

const readCachedItems = (userId, listId) => {
  const cachedItems = readOfflineCache(userId, `list-items:${listId}`);
  return Array.isArray(cachedItems) ? cachedItems : [];
};

const saveCachedItems = (userId, listId, items) =>
  writeOfflineCache(userId, `list-items:${listId}`, items);

const upsertItemList = (items, itemList) => {
  const exists = items.some((item) => item.id === itemList.id);
  const nextItems = exists
    ? items.map((item) => (item.id === itemList.id ? { ...item, ...itemList } : item))
    : [...items, itemList];

  return nextItems.sort((a, b) => a.item.name.localeCompare(b.item.name));
};

const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS);

const getItemSupermarket = (itemList) =>
  itemList.item.supermarket || "CUALQUIERA";

const getItemStatus = (item) =>
  item.status || (item.check_take ? ITEM_STATUSES.FOUND : ITEM_STATUSES.PENDING);

const getPrimaryCategoryIndex = (itemList) => {
  const category = itemList.item.categories?.[0] || "OTROS";
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? CATEGORY_ORDER.length : index;
};

const sortItemsForShopping = (items, sortMode) =>
  [...items].sort((a, b) => {
    if (sortMode === "category") {
      return (
        getPrimaryCategoryIndex(a) - getPrimaryCategoryIndex(b) ||
        a.item.name.localeCompare(b.item.name)
      );
    }

    const result = a.item.name.localeCompare(b.item.name);
    return sortMode === "asc" ? result : -result;
  });

export default function ListDo() {
  const { hogar_id, list_id } = useParams();
  const navigate = useNavigate();
  const userContext = useAtomValue(user);
  const offlineUserId = userContext?.id;
  const pendingActionsRef = useRef([]);
  const lastServerSyncAtRef = useRef(0);
  const [items, setItems] = useState(() =>
    readCachedItems(offlineUserId, list_id)
  );
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [socketConnected, setSocketConnected] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [supermarket, setSupermarket] = useState("");
  const [sortMode, setSortMode] = useState("category");
  const [showFilters, setShowFilters] = useState(false);
  const [modalCreateItem, setModalCreateItem] = useState(false);
  const [itemToEdit, setItemToEdit] = useState(null);
  const [pendingActions, setPendingActions] = useState(() =>
    readPendingActions(offlineUserId).filter(
      (action) => action.list_id === list_id
    )
  );

  useEffect(() => {
    setItems(readCachedItems(offlineUserId, list_id));
    setPendingActions(
      readPendingActions(offlineUserId).filter(
        (action) => action.list_id === list_id
      )
    );
  }, [list_id, offlineUserId]);

  const {
    data: dataList,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["getList", list_id],
    initialData: () => {
      const cachedItems = readCachedItems(offlineUserId, list_id);
      return cachedItems.length > 0 ? cachedItems : undefined;
    },
    queryFn: async () => {
      if (!navigator.onLine) {
        return readCachedItems(offlineUserId, list_id);
      }

      const response = await getList({ hogar_id, list_id });

      if (Array.isArray(response)) return response;

      return readCachedItems(offlineUserId, list_id) || response;
    },
  });

  const pendingActionIds = useMemo(
    () => new Set(pendingActions.map((action) => action.item_list_id)),
    [pendingActions]
  );

  useEffect(() => {
    pendingActionsRef.current = pendingActions;
  }, [pendingActions]);

  useEffect(() => {
    if (Array.isArray(dataList)) {
      setItems(
        applyPendingActionsToItems(dataList, pendingActionsRef.current)
      );
      lastServerSyncAtRef.current = Date.now();
    }
  }, [dataList]);

  const syncListFromServer = useCallback(
    async ({ silent = true } = {}) => {
      if (!navigator.onLine) {
        if (!silent) toast.error("No hay conexión para actualizar la lista");
        return false;
      }

      try {
        const response = await refetch();

        if (Array.isArray(response.data)) {
          setItems(
            applyPendingActionsToItems(
              response.data,
              pendingActionsRef.current
            )
          );
          lastServerSyncAtRef.current = Date.now();
          if (!silent) toast.success("Lista actualizada");
          return true;
        }

        if (response.data?.success === false && !silent) {
          toast.error(response.data.message || "No se ha podido actualizar");
        }
      } catch {
        if (!silent) toast.error("No se ha podido actualizar la lista");
      }

      return false;
    },
    [refetch]
  );

  useEffect(() => {
    saveCachedItems(offlineUserId, list_id, items);
  }, [items, list_id, offlineUserId]);

  useEffect(() => {
    savePendingActionsForList(offlineUserId, list_id, pendingActions);
  }, [list_id, offlineUserId, pendingActions]);

  useEffect(() => {
    const updateOnline = () => setIsOnline(navigator.onLine);

    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);

    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  useEffect(() => {
    const token = Cookies.get("token");
    const socket = io(getSocketUrl(), {
      auth: {
        token,
      },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    });

    const syncAfterReconnect = () => {
      socket.emit("list:join", { list_id });
      syncListFromServer({ silent: true });
    };

    socket.on("connect", () => {
      setSocketConnected(true);
      syncAfterReconnect();
    });

    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    socket.on("connect_error", () => {
      setSocketConnected(false);
    });

    socket.io.on("reconnect", syncAfterReconnect);

    socket.on("list:sync", (payload) => {
      if (payload.list_id === list_id && Array.isArray(payload.items)) {
        setItems(
          applyPendingActionsToItems(payload.items, pendingActionsRef.current)
        );
        lastServerSyncAtRef.current = Date.now();
      }
    });

    socket.on("itemlist:created", (itemList) => {
      if (itemList.list_id === list_id) {
        setItems((prev) => upsertItemList(prev, itemList));
      }
    });

    socket.on("itemlist:updated", (itemList) => {
      if (itemList.list_id === list_id) {
        setItems((prev) => upsertItemList(prev, itemList));
        if (itemList.clientMutationId) {
          setPendingActions((prev) =>
            prev.filter(
              (action) => action.clientMutationId !== itemList.clientMutationId
            )
          );
        }
      }
    });

    socket.on("itemlist:deleted", (itemList) => {
      if (itemList.list_id === list_id) {
        setItems((prev) => prev.filter((item) => item.id !== itemList.id));
      }
    });

    socket.on("list:error", (payload) => {
      if (payload?.list_id === list_id && payload.message) {
        toast.error(payload.message);
      }
    });

    return () => {
      socket.io.off("reconnect", syncAfterReconnect);
      socket.emit("list:leave", { list_id });
      socket.disconnect();
    };
  }, [list_id, syncListFromServer]);

  const flushPendingActions = useCallback(async () => {
    if (!navigator.onLine || pendingActions.length === 0) return;

    for (const action of pendingActions) {
      const response = await updateItemList({
        item_list_id: action.item_list_id,
        purchased_quantity: action.purchased_quantity,
        status:
          action.status ||
          (action.check_take ? ITEM_STATUSES.FOUND : ITEM_STATUSES.PENDING),
        clientMutationId: action.clientMutationId,
      });

      if (response.success === false) {
        toast.error(response.message);
        return;
      }

      if (response.itemList) {
        setItems((prev) => upsertItemList(prev, response.itemList));
      }

      setPendingActions((prev) =>
        prev.filter(
          (pendingAction) =>
            pendingAction.clientMutationId !== action.clientMutationId
        )
      );
    }
  }, [pendingActions]);

  useEffect(() => {
    if (isOnline) {
      flushPendingActions();
      syncListFromServer({ silent: true });
    }
  }, [flushPendingActions, isOnline, syncListFromServer]);

  useEffect(() => {
    if (socketConnected) {
      flushPendingActions();
      syncListFromServer({ silent: true });
    }
  }, [flushPendingActions, socketConnected, syncListFromServer]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        syncListFromServer({ silent: true });
      }
    };

    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [syncListFromServer]);

  useEffect(() => {
    const refreshDelay = socketConnected
      ? BACKGROUND_REFRESH_MS
      : SOCKET_DOWN_REFRESH_MS;

    const intervalId = window.setInterval(() => {
      if (!navigator.onLine) return;

      const elapsed = Date.now() - lastServerSyncAtRef.current;
      if (elapsed >= refreshDelay) {
        syncListFromServer({ silent: true });
      }
    }, refreshDelay);

    return () => window.clearInterval(intervalId);
  }, [socketConnected, syncListFromServer]);

  const handleStatusChange = (itemList, status) => {
    const quantity = itemList.quantity || 1;
    const purchasedQuantity =
      status === ITEM_STATUSES.FOUND ? quantity : 0;
    const action = {
      type: "update-status",
      list_id,
      item_list_id: itemList.id,
      status,
      purchased_quantity: purchasedQuantity,
      clientMutationId: createMutationId(),
      createdAt: Date.now(),
    };

    setItems((prev) =>
      prev.map((item) =>
        item.id === itemList.id
          ? {
              ...item,
              status,
              purchased_quantity: purchasedQuantity,
              check_take: status === ITEM_STATUSES.FOUND,
            }
          : item
      )
    );

    setPendingActions((prev) => [
      ...prev.filter((pendingAction) => pendingAction.item_list_id !== itemList.id),
      action,
    ]);
  };

  const handlePurchasedQuantityChange = (
    itemList,
    purchasedQuantity,
    statusOverride
  ) => {
    const quantity = itemList.quantity || 1;
    const nextPurchasedQuantity = Math.max(
      0,
      Math.min(quantity, purchasedQuantity)
    );
    const nextState = getPurchasedState(
      nextPurchasedQuantity,
      quantity,
      statusOverride
    );
    const action = {
      type: "update-purchased-quantity",
      list_id,
      item_list_id: itemList.id,
      purchased_quantity: nextPurchasedQuantity,
      status: nextState.status,
      clientMutationId: createMutationId(),
      createdAt: Date.now(),
    };

    setItems((prev) =>
      prev.map((item) =>
        item.id === itemList.id
          ? {
              ...item,
              purchased_quantity: nextPurchasedQuantity,
              status: nextState.status,
              check_take: nextState.check_take,
            }
          : item
      )
    );

    setPendingActions((prev) => [
      ...prev.filter(
        (pendingAction) => pendingAction.item_list_id !== itemList.id
      ),
      action,
    ]);
  };

  const handleItemUpdated = (updatedItem) => {
    setItems((prev) =>
      prev.map((itemList) =>
        itemList.item_id === updatedItem.id
          ? { ...itemList, item: { ...itemList.item, ...updatedItem } }
          : itemList
      )
    );
  };

  const handleEditProduct = (product) => {
    if (!isOnline) {
      toast.error("Editar productos necesita conexión a internet");
      return;
    }

    setItemToEdit(product);
  };

  const handleOpenCreateItem = () => {
    if (!isOnline) {
      toast.error("Añadir productos necesita conexión a internet");
      return;
    }

    setModalCreateItem(true);
  };

  const filteredItems = useMemo(() => {
    const searchNormalized = search.trim().toLowerCase();

    return items
      .filter((item) => {
        const matchesSearch = item.item.name
          .toLowerCase()
          .includes(searchNormalized);
        const matchesCategory =
          !category || category === "0" || item.item.categories?.includes(category);
        const matchesSupermarket =
          !supermarket || getItemSupermarket(item) === supermarket;

        return matchesSearch && matchesCategory && matchesSupermarket;
      })
      .sort((a, b) => {
        if (sortMode === "category") {
          return (
            getPrimaryCategoryIndex(a) - getPrimaryCategoryIndex(b) ||
            a.item.name.localeCompare(b.item.name)
          );
        }

        const result = a.item.name.localeCompare(b.item.name);
        return sortMode === "asc" ? result : -result;
      });
  }, [category, items, search, sortMode, supermarket]);

  const pendingItems = filteredItems.filter(
    (item) => getItemStatus(item) === ITEM_STATUSES.PENDING
  );
  const checkedItems = filteredItems.filter(
    (item) => getItemStatus(item) === ITEM_STATUSES.FOUND
  );
  const notFoundItems = filteredItems.filter(
    (item) => getItemStatus(item) === ITEM_STATUSES.NOT_FOUND
  );
  const renderCards = (sectionItems) =>
    sortItemsForShopping(sectionItems, sortMode).map((item) => (
      <CardItemList
        dataProv={item}
        type="do"
        key={item.id}
        pending={pendingActionIds.has(item.id)}
        onStatusChange={handleStatusChange}
        onPurchasedQuantityChange={handlePurchasedQuantityChange}
        onItemUpdated={handleItemUpdated}
        onEdit={handleEditProduct}
      />
    ));

  const renderStatusBlock = (title, sectionItems, titleTag = "h2") => {
    if (sectionItems.length === 0) return null;
    const Title = titleTag;

    return (
      <section className="flex flex-col gap-3">
        <Title className="font-semibold text-gray-900">{title}</Title>
        {renderCards(sectionItems)}
      </section>
    );
  };

  if (isLoading && items.length === 0) {
    return <ListSkeleton />;
  }
  if ((error || dataList?.success === false) && items.length === 0) {
   return <p className="text-center">Ha habido un error, recarga la página.</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <ButtonSecondary
              className="w-fit px-3"
              onClick={() => navigate(`/hogar/${hogar_id}`)}
              children={
                <span className="flex items-center gap-2">
                  <IoArrowBack /> Volver
                </span>
              }
            />
            <h1 className="text-2xl font-bold text-gray-900">Hacer la compra</h1>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <ButtonSecondary
              type="button"
              loading={isFetching && items.length > 0}
              loadingText="Actualizando..."
              onClick={() => syncListFromServer({ silent: false })}
            >
              <span className="flex items-center justify-center gap-2">
                <MdRefresh className="text-xl" />
                Actualizar lista
              </span>
            </ButtonSecondary>
            <ButtonGeneral
              data-tour="shopping-add-product"
              type="button"
              className="flex items-center justify-center gap-2"
              onClick={handleOpenCreateItem}
              disabled={!isOnline}
              title={
                isOnline
                  ? "Añadir producto"
                  : "Añadir productos necesita conexión a internet"
              }
            >
              <MdOutlineAddShoppingCart className="text-xl" />
              Añadir producto
            </ButtonGeneral>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <span
            data-tour="shopping-sync-status"
            className={`px-3 py-1 rounded-md ${
              isOnline ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
            }`}
          >
            {isOnline ? "Online" : "Sin conexión"}
          </span>
          <span
            className={`px-3 py-1 rounded-md ${
              socketConnected
                ? "bg-blue-100 text-blue-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {socketConnected ? "Tiempo real activo" : "Reconectando tiempo real"}
          </span>
          {pendingActions.length > 0 && (
            <span className="px-3 py-1 rounded-md bg-amber-100 text-amber-700">
              {pendingActions.length} cambio pendiente
            </span>
          )}
          {(error || dataList?.success === false) && items.length > 0 && (
            <span className="px-3 py-1 rounded-md bg-amber-100 text-amber-700">
              Mostrando copia local
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <InputGeneral
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar producto..."
        />
        <ButtonSecondary
          type="button"
          onClick={() => setShowFilters((prev) => !prev)}
          children={
            <span className="flex items-center gap-2">
              <FaSlidersH /> Filtros
            </span>
          }
        />
      </div>

      {showFilters && (
        <div className="grid gap-3 rounded-xl border border-gray-200 bg-white p-4 md:grid-cols-3">
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="w-full h-12 px-4 rounded-lg border border-gray-200 bg-white text-gray-900 focus:border-(--color-primary) focus:ring-1 focus:ring-(--color-primary) transition-colors outline-none text-base"
          >
            <option value="">Todas las categorías</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <SelectSupermarket
            value={supermarket}
            onChange={setSupermarket}
            includeAll
          />
          <select
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value)}
            className="w-full h-12 px-4 rounded-lg border border-gray-200 bg-white text-gray-900 focus:border-(--color-primary) focus:ring-1 focus:ring-(--color-primary) transition-colors outline-none text-base"
          >
            <option value="category">Categorías</option>
            <option value="asc">A-Z</option>
            <option value="desc">Z-A</option>
          </select>
        </div>
      )}

      {items.length === 0 && (
        <p className="text-center">Esta lista todavía no tiene productos.</p>
      )}

      {items.length > 0 && filteredItems.length === 0 && (
        <p className="text-center">No hay productos con esos filtros.</p>
      )}

      {renderStatusBlock("Faltan", pendingItems)}
      {renderStatusBlock("Productos no encontrados", notFoundItems)}
      {renderStatusBlock("Comprados", checkedItems)}
      {modalCreateItem && (
        <ModalItemAdd
          hogar_id={hogar_id}
          list_id={list_id}
          existingItemIds={Array.from(
            new Set(items.map((itemList) => itemList.item_id || itemList.item?.id))
          )}
          onItemAdded={() => {
            refetch();
          }}
          onClickClosed={() => {
            setModalCreateItem(false);
          }}
        />
      )}
      {itemToEdit && (
        <ModalItem
          data={itemToEdit}
          onClickClosed={() => {
            setItemToEdit(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}
