import ModalFrame from "./ModalFrame";
import { useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import SearchField from "../Input/SearchField";
import { productPlaceholder } from "../../utils/productPlaceholder";
import LoadMore from "../Pagination/LoadMore";
import { addItemToList } from "../../api/list";
import { filterParamsItems } from "../../api/item";
import ModalItem from "./ModalItem";
import { currentLimit, getPaginatedRows, getPaginationMeta, nextLimit } from "../../utils/pagination";
import { ListSkeleton } from "../Skeleton/Skeleton";
import { CATEGORY_LABELS } from "../../constants/categories";
import { createMutationId } from "../../utils/offlineShopping";
import { MdAdd, MdClose, MdOutlineRemove } from "react-icons/md";

const STEP = 24;
const imageFor = (item, width) => item?.image ? `https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_${width}/${item.image}` : "";

export default function ModalItemAdd({
  onClickClosed,
  hogar_id,
  list_id,
  onItemAdded,
  existingItemIds = [],
  initialSearch = "",
}) {
  const initialSearchValue = initialSearch.trim();
  const [itemParams, setItemParams] = useState({
    name: initialSearchValue,
    category: "",
    supermarket: "",
    element: "productos",
  });
  const [searchValue, setSearchValue] = useState(initialSearchValue);
  // Lo elegido se guarda con el producto entero para poder enseñarlo aunque
  // ya no salga en la búsqueda actual: { [id]: { item, qty } }.
  const [selected, setSelected] = useState({});
  const [limit, setLimit] = useState({ key: "", n: STEP });
  const [adding, setAdding] = useState(false);
  const [modalCreateProduct, setModalCreateProduct] = useState(false);
  const [addedItemIds, setAddedItemIds] = useState([]);
  const mutationIdsRef = useRef(new Map());
  const excludedItemIds = useMemo(
    () => [...new Set([...existingItemIds, ...addedItemIds].filter(Boolean))],
    [addedItemIds, existingItemIds]
  );

  const onSubmitClearParams = () => {
    setSearchValue("");
    setItemParams({
      name: "",
      category: "",
      supermarket: "",
      element: "productos",
    });
  };

  const limitKey = [itemParams.name, itemParams.category, itemParams.supermarket].join("|");
  const pageSize = currentLimit(limit, limitKey, STEP);
  const {
    data: items,
    isLoading,
    isPlaceholderData: loadingMore,
    error,
  } = useQuery({
    queryKey: ["itemsToAddList", hogar_id, itemParams, pageSize, excludedItemIds],
    placeholderData: keepPreviousData,
    queryFn: () =>
      filterParamsItems({
        ...itemParams,
        page: 1,
        pageSize,
        id_home: hogar_id,
        exclude_item_ids: excludedItemIds,
      }),
  });

  const mutationAddItem = useMutation({
    mutationFn: async (data) => {
      if (!navigator.onLine) {
        return {
          success: false,
          message: "Añadir productos necesita conexión a internet",
        };
      }

      const key = `${data.list_id || list_id}:${data.item_id}`;
      if (!mutationIdsRef.current.has(key)) {
        mutationIdsRef.current.set(key, createMutationId());
      }
      return addItemToList({
        ...data,
        clientMutationId: data.clientMutationId || mutationIdsRef.current.get(key),
      });
    },
    onSuccess: (data, variables) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        toast.success(data.message || "Producto añadido correctamente");
        const addedItemId = data?.item?.id || data?.item_id || variables?.item_id;
        if (addedItemId) {
          setAddedItemIds((prev) => [
            ...new Set([...prev, addedItemId]),
          ]);
        }
        onItemAdded?.();
      }
    },
  });

  useEffect(() => {
    if (error) toast.error("Error al cargar productos");
  }, [error]);

  useEffect(() => {
    const searchTimer = setTimeout(() => {
      const nextName = searchValue.trim();

      setItemParams((prev) => (prev.name === nextName ? prev : { ...prev, name: nextName }));
    }, 250);

    return () => clearTimeout(searchTimer);
  }, [searchValue]);

  const itemRows = getPaginatedRows(items);
  const hasMore = Boolean(getPaginationMeta(items).hasNextPage);
  const hiddenItemIds = useMemo(
    () => new Set(excludedItemIds),
    [excludedItemIds]
  );

  const availableItems = itemRows.filter(
    (item) => !hiddenItemIds.has(item.id)
  );
  const searchName = itemParams.name.trim();
  const canCreateSearchedProduct = !isLoading;

  const addCreatedProductToList = (item) => {
    if (!item?.id) return;

    mutationAddItem.mutate({
      list_id,
      item_id: item.id,
      quantity: 1,
    });
  };

  const selectedIds = Object.keys(selected);
  const selectedCount = selectedIds.length;
  const choose = (item) => setSelected((prev) => {
    if (prev[item.id]) { const next = { ...prev }; delete next[item.id]; return next; }
    return { ...prev, [item.id]: { item, qty: 1 } };
  });
  const unselect = (itemId) => setSelected((prev) => { const next = { ...prev }; delete next[itemId]; return next; });
  const changeAmount = (item, amount) => setSelected((prev) => {
    const next = { ...prev };
    if (amount <= 0) delete next[item.id]; else next[item.id] = { item: prev[item.id]?.item || item, qty: amount };
    return next;
  });
  const addSelected = async () => {
    if (!navigator.onLine) { toast.error("Añadir productos necesita conexión a internet"); return; }
    setAdding(true);
    let added = 0;
    const failed = {};
    for (const itemId of selectedIds) {
      const key = `${list_id}:${itemId}`;
      if (!mutationIdsRef.current.has(key)) mutationIdsRef.current.set(key, createMutationId());
      const response = await addItemToList({ list_id, item_id: itemId, quantity: selected[itemId].qty, clientMutationId: mutationIdsRef.current.get(key) }).catch(() => ({ success: false }));
      if (response?.success === false) failed[itemId] = selected[itemId];
      else added += 1;
    }
    setAdding(false);
    if (added) {
      toast.success(added === 1 ? "1 producto añadido a la lista" : `${added} productos añadidos a la lista`);
      onItemAdded?.();
    }
    if (Object.keys(failed).length) {
      toast.error("Algunos productos no se han podido añadir. Inténtalo de nuevo.");
      setSelected(failed);
    } else {
      onClickClosed?.();
    }
  };
  const busy = adding || mutationAddItem.isPending;
  const footer = selectedCount > 0 ? (
    <div className="rd-picked-footer">
      <div className="rd-picked" aria-label="Productos elegidos">
        {Object.values(selected).map(({ item, qty }) => {
          const placeholder = productPlaceholder(item);
          const photo = imageFor(item, 120);
          return (
            <span key={item.id} className="rd-picked-chip">
              <span className="rd-picked-pic" style={photo ? undefined : placeholder.style}>{photo ? <img src={photo} alt="" /> : placeholder.letter}</span>
              <span className="rd-picked-name">{item.name}</span>
              {qty > 1 && <span className="rd-picked-qty">×{qty}</span>}
              <button type="button" aria-label={`Quitar ${item.name} de lo elegido`} onClick={() => unselect(item.id)} disabled={busy}><MdClose aria-hidden="true" /></button>
            </span>
          );
        })}
      </div>
      <div className="flex w-full gap-2">
        <button type="button" className="rd-btn gray" onClick={() => setSelected({})} disabled={busy}>Quitar todo</button>
        <button type="button" className="rd-btn fill wide" onClick={addSelected} disabled={busy}>{adding ? "Añadiendo…" : `Añadir ${selectedCount === 1 ? "1 producto" : `${selectedCount} productos`}`}</button>
      </div>
    </div>
  ) : canCreateSearchedProduct ? (
    <button type="button" className="rd-btn tint wide" style={{ width: "100%" }} onClick={() => setModalCreateProduct(true)} disabled={busy}>{searchName ? `Crear «${searchName}» y añadirlo` : "Crear un producto nuevo"}</button>
  ) : null;

  return (
    <>
      <ModalFrame title="Añadir a la lista" onClose={onClickClosed} busy={busy} width="760px" className="notapp-add-picker" footer={footer}>
        <div className="flex flex-col gap-3">
          <SearchField id="nameFindItem" value={searchValue} onChange={setSearchValue} onClear={onSubmitClearParams} placeholder="Buscar o crear producto" />
          {isLoading && <ListSkeleton rows={3} />}
          {items?.success === false && <p className="rd-empty">No se han podido cargar los productos.</p>}
          {itemRows.length > 0 && availableItems.length === 0 && <p className="rd-empty">Todos los productos encontrados ya están en la lista.</p>}
          {itemRows.length === 0 && !isLoading && <p className="rd-empty">{searchName ? `No tienes «${searchName}» en el catálogo. Puedes crearlo abajo.` : "Todavía no hay productos en el catálogo."}</p>}
          {availableItems.length > 0 && (
            <div className="rd-tiles">
              {availableItems.map((item) => {
                const amount = selected[item.id]?.qty || 0;
                const imageUrl = imageFor(item, 400);
                const placeholder = productPlaceholder(item);
                const subtitle = item.description?.trim() || (item.categories || []).map((category) => CATEGORY_LABELS[category] || category).join(" · ");
                return (
                  <article key={item.id} className={`rd-tile ${amount ? "is-selected" : ""}`}>
                    <button type="button" className="rd-tile-img" style={imageUrl ? undefined : placeholder.style} aria-pressed={Boolean(amount)} aria-label={`${amount ? "Quitar" : "Elegir"} ${item.name}`} onClick={() => choose(item)}>
                      {imageUrl ? <img src={imageUrl} alt="" loading="lazy" /> : placeholder.letter}
                    </button>
                    {amount > 0 && <button type="button" className="rd-unpick" aria-label={`Quitar ${item.name} de lo elegido`} onClick={() => unselect(item.id)}><MdClose aria-hidden="true" /></button>}
                    {amount ? (
                      <div className="rd-stepper" aria-label={`Cantidad de ${item.name}`}>
                        <button type="button" aria-label={`Restar una unidad de ${item.name}`} onClick={() => changeAmount(item, amount - 1)}><MdOutlineRemove /></button>
                        <span aria-live="polite">{amount}</span>
                        <button type="button" aria-label={`Sumar una unidad de ${item.name}`} onClick={() => changeAmount(item, amount + 1)}><MdAdd /></button>
                      </div>
                    ) : (
                      <button type="button" className="rd-add-btn" aria-label={`Elegir ${item.name}`} onClick={() => choose(item)}><MdAdd aria-hidden="true" /></button>
                    )}
                    <div className="rd-tile-meta"><b>{item.name}</b><small>{subtitle || " "}</small></div>
                  </article>
                );
              })}
            </div>
          )}
          <LoadMore hasMore={hasMore} loading={loadingMore} onMore={() => setLimit((state) => nextLimit(state, limitKey, STEP))} label="Ver más productos" />
        </div>
      </ModalFrame>
      {modalCreateProduct && (
        <ModalItem
          initialName={searchName}
          onCreated={addCreatedProductToList}
          onClickClosed={() => setModalCreateProduct(false)}
        />
      )}
    </>
  );
}
