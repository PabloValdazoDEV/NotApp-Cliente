import { useNavigate, useParams } from "react-router";
import CardItemList from "../components/Cards/CardItemList";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import { finishList, getList, getListHome, updateItemList } from "../api/list";
import { getSocketUrl } from "../api/socket";
import SearchField from "../components/Input/SearchField";
import { FiChevronLeft, FiEdit2, FiMoreHorizontal, FiPlus } from "react-icons/fi";
import ButtonSecondary from "../components/Buttons/ButtonSecondary";
import { FaSlidersH } from "react-icons/fa";
import SelectSupermarket from "../components/Input/SelectSupermarket";
import { CATEGORY_LABELS } from "../constants/categories";
import { ListSkeleton } from "../components/Skeleton/Skeleton";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import ModalItemAdd from "../components/Modal/ModalItemAdd";
import ModalItem from "../components/Modal/ModalItem";
import ModalList from "../components/Modal/ModalList";
import CarryMissingDialog from "../components/Shopping/CarryMissingDialog";
import { getCarryMissingOptions, undoCarryMissingItems } from "../api/shoppingCompletion";
import { getPendingShoppingProductIds, getShoppingSummary, isShoppingComplete, normalizeShoppingSearch, reconcileShoppingItem } from "../utils/shoppingCompletion";
import "../components/Shopping/ShoppingLook.css";
import { MdRefresh } from "react-icons/md";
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
    ? items.map((item) => (item.id === itemList.id ? reconcileShoppingItem(item, itemList) : item))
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
  const { list_id } = useParams();
  const currentUser = useAtomValue(user);
  return <ListDoContent key={`${currentUser?.id || "guest"}:${list_id}`} />;
}

function ListDoContent() {
  const { hogar_id, list_id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userContext = useAtomValue(user);
  const offlineUserId = userContext?.id;
  const pendingActionsRef = useRef(readPendingActions(offlineUserId).filter((action) => action.list_id === list_id));
  const flushingRef = useRef(false);
  const lastServerSyncAtRef = useRef(0);
  const [items, setItems] = useState(() =>
    applyPendingActionsToItems(readCachedItems(offlineUserId, list_id), pendingActionsRef.current)
  );
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [socketConnected, setSocketConnected] = useState(false);
  const [closedLocally, setClosedLocally] = useState(null);
  const [closingList, setClosingList] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [supermarket, setSupermarket] = useState("");
  const [sortMode, setSortMode] = useState("category");
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState(() => { try { return localStorage.getItem("notapp:shopping-view") === "grid" ? "grid" : "list"; } catch { return "list"; } });
  const changeView = (next) => { setView(next); try { localStorage.setItem("notapp:shopping-view", next); } catch { /* sin almacenamiento */ } };
  const [statusFilter, setStatusFilter] = useState("");
  const [modalCarry, setModalCarry] = useState(false);
  const [modalNewList, setModalNewList] = useState(false);
  const [itemImageToEdit, setItemImageToEdit] = useState(null);
  const [carryReceipt, setCarryReceipt] = useState(() => readOfflineCache(offlineUserId, `list-carry:${list_id}`));
  const [modalCreateItem, setModalCreateItem] = useState(false);
  const [itemToEdit, setItemToEdit] = useState(null);
  const [pendingActions, setPendingActions] = useState(() =>
    readPendingActions(offlineUserId).filter(
      (action) => action.list_id === list_id
    )
  );

  const rememberPendingActions = useCallback((nextActions) => {
    pendingActionsRef.current = nextActions;
    setPendingActions(nextActions);
    savePendingActionsForList(offlineUserId, list_id, nextActions);
  }, [offlineUserId, list_id]);

  const acknowledgeServerItem = useCallback((itemList, mutationId) => {
    const nextActions = mutationId
      ? pendingActionsRef.current.filter((action) => action.clientMutationId !== mutationId)
      : pendingActionsRef.current;
    if (mutationId) rememberPendingActions(nextActions);
    setItems((prev) => applyPendingActionsToItems(upsertItemList(prev, itemList), nextActions));
  }, [rememberPendingActions]);

  const homeLists = useQuery({
    queryKey: ["getListHome", hogar_id],
    queryFn: () => getListHome(hogar_id),
    enabled: isOnline,
  });
  const sourceList = homeLists.data?.data?.lists?.find((list) => list.id === list_id);


  const {
    data: dataList,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["getList", list_id, offlineUserId],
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

      throw new Error(response?.message || "No se ha podido actualizar la lista");
    },
    retry: 0,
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

        if (response.isError) {
          if (!silent) toast.error(response.error?.message || "No se ha podido actualizar la lista");
          return false;
        }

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
        acknowledgeServerItem(itemList, itemList.clientMutationId);
      }
    });

    socket.on("itemlist:updated", (itemList) => {
      if (itemList.list_id === list_id) {
        acknowledgeServerItem(itemList, itemList.clientMutationId);
      }
    });

    socket.on("itemlist:deleted", (itemList) => {
      if (itemList.list_id === list_id) {
        rememberPendingActions(pendingActionsRef.current.filter((action) => action.item_list_id !== itemList.id));
        setItems((prev) => prev.filter((item) => item.id !== itemList.id));
      }
    });

    socket.on("list:changed", (payload) => {
      if (payload?.list_id === list_id) {
        syncListFromServer({ silent: true });
        queryClient.invalidateQueries({ queryKey: ["getListHome", hogar_id] });
        queryClient.invalidateQueries({ queryKey: ["carryMissingOptions", list_id] });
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
  }, [acknowledgeServerItem, hogar_id, list_id, queryClient, rememberPendingActions, syncListFromServer]);

  const flushPendingActions = useCallback(async () => {
    if (!navigator.onLine || flushingRef.current || !pendingActionsRef.current.length) return;
    flushingRef.current = true;
    try {
      while (navigator.onLine && pendingActionsRef.current.length > 0) {
        const action = pendingActionsRef.current[0];
        const response = await updateItemList({
          item_list_id: action.item_list_id,
          purchased_quantity: action.purchased_quantity,
          status: action.status || (action.check_take ? ITEM_STATUSES.FOUND : ITEM_STATUSES.PENDING),
          clientMutationId: action.clientMutationId,
        });
        if (response?.success === false) {
          toast.error(response.message || "El cambio sigue guardado en este dispositivo");
          return;
        }
        if (response.itemList) acknowledgeServerItem(response.itemList, action.clientMutationId);
        else rememberPendingActions(pendingActionsRef.current.filter((queued) => queued.clientMutationId !== action.clientMutationId));
      }
    } catch {
      toast.error("El cambio sigue guardado. Se enviará cuando se recupere la conexión.");
    } finally {
      flushingRef.current = false;
    }
  }, [acknowledgeServerItem, rememberPendingActions]);

  useEffect(() => {
    if (isOnline) {
      flushPendingActions();
      syncListFromServer({ silent: true });
    }
  }, [flushPendingActions, isOnline, pendingActions, syncListFromServer]);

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

    rememberPendingActions([
      ...pendingActionsRef.current.filter((queued) => queued.item_list_id !== itemList.id),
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

    rememberPendingActions([
      ...pendingActionsRef.current.filter((queued) => queued.item_list_id !== itemList.id),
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
    const searchNormalized = normalizeShoppingSearch(search);

    return items
      .filter((item) => {
        const matchesSearch = normalizeShoppingSearch(item.item.name).includes(searchNormalized);
        const matchesCategory =
          !category || category === "0" || item.item.categories?.includes(category);
        const matchesSupermarket =
          !supermarket || getItemSupermarket(item) === supermarket;

        return matchesSearch && matchesCategory && matchesSupermarket && (!statusFilter || getItemStatus(item) === statusFilter);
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
  }, [category, items, search, sortMode, statusFilter, supermarket]);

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
        view={view}
        key={item.id}
        pending={pendingActionIds.has(item.id)}
        onStatusChange={handleStatusChange}
        onPurchasedQuantityChange={handlePurchasedQuantityChange}
        onItemUpdated={handleItemUpdated}
        onEdit={handleEditProduct}
        onImageClick={setItemImageToEdit}
      />
    ));

  const renderStatusBlock = (title, sectionItems) => sectionItems.length > 0 && (
    <section aria-label={title}>
      <h2 className="rd-group-title">{title} · {sectionItems.length}</h2>
      {view === "grid"
        ? <div className="rd-tiles">{renderCards(sectionItems)}</div>
        : <div className="rd-group" style={{ "--rd-indent": "76px" }}>{renderCards(sectionItems)}</div>}
    </section>
  );
  const summary = getShoppingSummary(items);
  const complete = isShoppingComplete(items);
  const hasFilters = Boolean(search.trim() || category || supermarket || statusFilter || sortMode !== "category");
  const clearFilters = () => { setSearch(""); setCategory(""); setSupermarket(""); setStatusFilter(""); setSortMode("category"); };
  const carryOptions = useQuery({
    queryKey: ["carryMissingOptions", list_id],
    queryFn: () => getCarryMissingOptions(list_id),
    enabled: complete && summary.missing > 0 && isOnline && pendingActions.length === 0,
    staleTime: 0,
  });
  useEffect(() => {
    if (carryOptions.data?.success === true) {
      const serverCarry = carryOptions.data.carry || null;
      setCarryReceipt(serverCarry);
      writeOfflineCache(offlineUserId, `list-carry:${list_id}`, serverCarry);
    }
  }, [carryOptions.data, list_id, offlineUserId]);
  const carried = carryOptions.data?.success === true ? carryOptions.data.carry : carryReceipt;
  const carriedTargetId = carried?.target_list_id || sourceList?.not_found_copy_list_id;
  const onCarried = (response) => {
    const receipt = response.carry || { target_list_id: response.list.id };
    setCarryReceipt(receipt);
    writeOfflineCache(offlineUserId, `list-carry:${list_id}`, receipt);
    queryClient.invalidateQueries({ queryKey: ["getListHome", hogar_id] });
    toast((notice) => <span className="flex items-center gap-3 text-sm"><span>Lo que falta, guardado en «{response.list?.title || "otra lista"}»</span>{receipt.id && <button type="button" className="min-h-11 font-semibold text-blue-600" onClick={async (event) => {
      const undoButton = event.currentTarget;
      undoButton.disabled = true;
      const undone = await undoCarryMissingItems({ list_id, carry_id: receipt.id, clientMutationId: createMutationId() });
      if (undone.success === false) { undoButton.disabled = false; toast.error(undone.message); return; }
      setCarryReceipt(null); writeOfflineCache(offlineUserId, `list-carry:${list_id}`, null);
      queryClient.invalidateQueries({ queryKey: ["carryMissingOptions", list_id] });
      queryClient.invalidateQueries({ queryKey: ["getListHome", hogar_id] });
      queryClient.invalidateQueries({ queryKey: ["getList", receipt.target_list_id] });
      toast.dismiss(notice.id); toast.success("Traslado deshecho");
    }}>Deshacer</button>}</span>, { duration: 8000 });
  };

  // «Cancelar»: da la compra por terminada sin pasar lo que falta a otra lista.
  const listClosed = closedLocally ?? Boolean(sourceList?.listCheck);
  const closeShopping = async () => {
    setClosingList(true);
    const response = await finishList(list_id, true);
    setClosingList(false);
    if (response.success === false) { toast.error(response.message); return; }
    setClosedLocally(true);
    queryClient.invalidateQueries({ queryKey: ["getListHome", hogar_id] });
    toast.success("Compra cerrada");
    navigate(`/hogar/${hogar_id}`);
  };

  if (isLoading && items.length === 0) {
    return <ListSkeleton />;
  }
  if ((error || dataList?.success === false) && items.length === 0) {
    return <div className="notapp-shopping-empty" role="alert">{error?.message || "No se ha podido cargar la lista."}<button type="button" onClick={() => syncListFromServer({ silent: false })}>Reintentar</button></div>;
  }

  const productsFound = items.filter((item) => getItemStatus(item) === ITEM_STATUSES.FOUND).length;
  const showStatus = !isOnline || pendingActions.length > 0 || ((error || dataList?.success === false) && items.length > 0);

  return (
    <div className="notapp-shopping-page rd-page">
      <div className="rd-topbar">
        <button type="button" className="rd-back" onClick={() => navigate(`/hogar/${hogar_id}`)}><FiChevronLeft aria-hidden="true" />Listas</button>
        <div className="rd-topbar-actions">
          <button type="button" data-tour="shopping-add-product" className="rd-icon-btn" disabled={!isOnline} aria-label="Añadir producto" title={isOnline ? "Añadir producto" : "Añadir productos necesita conexión"} onClick={handleOpenCreateItem}><FiPlus aria-hidden="true" /></button>
          <details className="rd-menu">
            <summary className="rd-icon-btn" aria-label="Más opciones de la compra" title="Más opciones"><FiMoreHorizontal aria-hidden="true" /></summary>
            <div className="rd-menu-panel">
              <button type="button" disabled={isFetching} onClick={(event) => { event.currentTarget.closest("details").open = false; syncListFromServer({ silent: false }); }}>Actualizar<MdRefresh aria-hidden="true" /></button>
              <button type="button" onClick={(event) => { event.currentTarget.closest("details").open = false; navigate(`/hogar/${hogar_id}/${list_id}/add`); }}>Preparar lista<FiEdit2 aria-hidden="true" /></button>
            </div>
          </details>
        </div>
      </div>
      <div>
        <h1 className="rd-large">{sourceList?.title || "Hacer la compra"}</h1>
        <p className="rd-sub">Hacer la compra</p>
      </div>
      {showStatus && <p data-tour="shopping-sync-status" className="rd-status-line" role="status">
        {!isOnline ? "Sin conexión · lo que marques se guarda en este dispositivo" : "Conectado"}
        {pendingActions.length > 0 && ` · ${pendingActions.length} ${pendingActions.length === 1 ? "cambio por enviar" : "cambios por enviar"}`}
        {(error || dataList?.success === false) && items.length > 0 && " · mostrando la copia guardada"}
      </p>}
      {items.length > 0 && <div className="rd-progress-block" aria-label="Progreso de la compra">
        <div><b>{summary.purchased} de {summary.total} unidades</b><span>{productsFound} de {items.length} productos</span></div>
        <div className="rd-progress" role="progressbar" aria-valuenow={summary.purchased} aria-valuemin={0} aria-valuemax={summary.total} aria-label="Unidades compradas"><span className="is-purchased" style={{ width: `${summary.purchased / summary.total * 100}%` }} /><span className="is-pending" style={{ width: `${summary.pending / summary.total * 100}%` }} /><span className="is-missing" style={{ width: `${summary.missing / summary.total * 100}%` }} /></div>
      </div>}
      {complete && <div className="notapp-shopping-complete" role="status"><div><strong>Compra finalizada</strong><p>{carriedTargetId ? "Lo que faltaba ya está en otra lista." : summary.missing && !listClosed ? `${summary.missing === 1 ? "Falta 1 unidad" : `Faltan ${summary.missing} unidades`}. ¿Continúas con otra compra?` : summary.missing ? "Cerrada sin lo que faltaba." : "Todo comprado"}</p></div>
        {carriedTargetId ? <ButtonSecondary onClick={() => navigate(`/hogar/${hogar_id}/${carriedTargetId}/add`)}>Ver lista</ButtonSecondary>
          : summary.missing > 0 && !listClosed ? <div className="notapp-shopping-complete-actions"><ButtonSecondary disabled={!isOnline || pendingActions.length > 0 || closingList} onClick={closeShopping}>Cancelar</ButtonSecondary><ButtonGeneral disabled={!isOnline || pendingActions.length > 0 || closingList} onClick={() => setModalCarry(true)}>{pendingActions.length ? "Guardando…" : "Continuar con otra compra"}</ButtonGeneral></div>
          : <ButtonSecondary onClick={() => navigate(`/hogar/${hogar_id}`)}>Volver al hogar</ButtonSecondary>}
      </div>}
      {items.length > 0 && <div className="rd-seg" data-tour="shopping-view" role="group" aria-label="Cómo ver la compra"><button type="button" aria-pressed={view === "list"} onClick={() => changeView("list")}>Lista</button><button type="button" aria-pressed={view === "grid"} onClick={() => changeView("grid")}>Fotos</button></div>}
      <div className="rd-search-row">
        <SearchField value={search} onChange={setSearch} placeholder="Buscar en la compra" label="Buscar producto en la compra" />
        <button type="button" className="rd-icon-btn" style={{ width: 42, height: 42, borderRadius: 12, background: hasFilters ? "var(--rd-blue)" : undefined, color: hasFilters ? "#fff" : undefined }} aria-expanded={showFilters} aria-controls="shopping-filters" aria-label="Filtros" title="Filtros" onClick={() => setShowFilters((value) => !value)}><FaSlidersH aria-hidden="true" /></button>
      </div>
      {showFilters && <div id="shopping-filters" className="notapp-shopping-filters">
        <label>Estado<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Todos los productos</option><option value="PENDING">Pendientes</option><option value="FOUND">En la cesta</option><option value="NOT_FOUND">No encontrados</option></select></label>
        <label>Categoría<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Todas las categorías</option>{Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Supermercado<SelectSupermarket value={supermarket} onChange={setSupermarket} includeAll /></label>
        <label>Orden<select value={sortMode} onChange={(event) => setSortMode(event.target.value)}><option value="category">Categorías</option><option value="asc">A–Z</option><option value="desc">Z–A</option></select></label>
        <button type="button" className="notapp-clear-filters" onClick={clearFilters}>Quitar todos los filtros</button>
      </div>}
      {items.length === 0 && <div className="notapp-shopping-empty">Esta lista todavía no tiene productos.{isOnline && <button type="button" onClick={handleOpenCreateItem}>Añadir productos</button>}</div>}
      {items.length > 0 && filteredItems.length === 0 && <div className="notapp-shopping-empty">No hay productos con esos filtros.<button type="button" onClick={clearFilters}>Quitar filtros</button></div>}
      {renderStatusBlock("Pendientes", pendingItems)}
      {renderStatusBlock("No encontrados", notFoundItems)}
      {renderStatusBlock("En la cesta", checkedItems)}
      {items.length > 0 && <p className="rd-hint">Toca la cesta para meter un producto. Desliza la fila a la izquierda si no lo encuentras.</p>}
      {modalCreateItem && <ModalItemAdd hogar_id={hogar_id} list_id={list_id} existingItemIds={getPendingShoppingProductIds(items)} onItemAdded={() => refetch()} onClickClosed={() => setModalCreateItem(false)} />}
      {itemToEdit && <ModalItem data={itemToEdit} onClickClosed={() => { setItemToEdit(null); refetch(); }} />}
      {itemImageToEdit && <ModalItem data={itemImageToEdit} imageOnly onClickClosed={() => { setItemImageToEdit(null); refetch(); }} />}
      {modalCarry && <CarryMissingDialog hogar_id={hogar_id} list_id={list_id} items={items} sourceTitle={sourceList?.title || "la compra"} onClose={() => setModalCarry(false)} onCarried={onCarried} />}
      {modalNewList && <ModalList id_home={hogar_id} onClickClosed={() => setModalNewList(false)} onCreated={(list) => { if (list?.id) navigate(`/hogar/${hogar_id}/${list.id}/add`); }} />}
    </div>
  );
}
