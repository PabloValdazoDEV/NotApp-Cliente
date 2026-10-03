import ModalFrame from "./ModalFrame";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import InputGeneral from "../Input/InputGeneral";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import PillGenerical from "../Pill/PillGenerical";
import Pagination from "../Pagination/Pagination";
import { addItemToList } from "../../api/list";
import { filterParamsItems } from "../../api/item";
import { IoMdClose } from "react-icons/io";
import ModalItem from "./ModalItem";
import { getPaginatedRows, getPaginationMeta } from "../../utils/pagination";
import { ListSkeleton } from "../Skeleton/Skeleton";
import { SUPERMARKET_LABELS } from "../../constants/supermarkets";
import { createMutationId } from "../../utils/offlineShopping";
import {
  MdAdd,
  MdOutlineAddShoppingCart,
  MdOutlineImage,
  MdOutlineRemove,
} from "react-icons/md";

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
    page: 1,
    name: initialSearchValue,
    category: "",
    supermarket: "",
    element: "productos",
  });
  const [searchValue, setSearchValue] = useState(initialSearchValue);
  const [quantities, setQuantities] = useState({});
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
      page: 1,
      name: "",
      category: "",
      supermarket: "",
      element: "productos",
    });
  };

  const {
    data: items,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["itemsToAddList", hogar_id, itemParams, excludedItemIds],
    queryFn: () =>
      filterParamsItems({
        ...itemParams,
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

      setItemParams((prev) => {
        if (prev.name === nextName && prev.page === 1) return prev;

        return {
          ...prev,
          page: 1,
          name: nextName,
        };
      });
    }, 250);

    return () => clearTimeout(searchTimer);
  }, [searchValue]);

  const itemRows = getPaginatedRows(items);
  const pagination = getPaginationMeta(items);
  const hiddenItemIds = useMemo(
    () => new Set(excludedItemIds),
    [excludedItemIds]
  );

  const availableItems = itemRows.filter(
    (item) => !hiddenItemIds.has(item.id)
  );
  const searchName = itemParams.name.trim();
  const canCreateSearchedProduct = !isLoading;

  useEffect(() => {
    const totalPages = Number(pagination?.totalPages);
    const lastValidPage = Math.max(totalPages || 1, 1);

    if (!isLoading && itemParams.page > lastValidPage) {
      setItemParams((prev) => ({
        ...prev,
        page: lastValidPage,
      }));
    }
  }, [isLoading, itemParams.page, pagination?.totalPages]);

  const addCreatedProductToList = (item) => {
    if (!item?.id) return;

    mutationAddItem.mutate({
      list_id,
      item_id: item.id,
      quantity: 1,
    });
  };

  return (
    <>
      <ModalFrame title="Añadir producto" onClose={onClickClosed} busy={mutationAddItem.isPending} mode="legacy" className="notapp-add-picker">
        <div className="relative w-full max-w-[640px] flex flex-col bg-white rounded-2xl shadow-2xl max-h-[90vh]">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 shrink-0">
            <h1 className="text-xl font-semibold tracking-tight text-gray-900">
              Añadir producto
            </h1>
            <button
              type="button"
              className="p-2 rounded-full text-gray-400 hover:text-gray-500 hover:bg-gray-100 transition-colors"
              onClick={onClickClosed}
            >
              <IoMdClose className="text-2xl" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar sm:px-5">
            <div className="flex w-full flex-row items-center gap-2">
              <InputGeneral
                placeholder="Buscar un producto…"
                id="nameFindItem"
                name="nameFindItem"
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
              />
              <button
                type="button"
                onClick={onSubmitClearParams}
                aria-label="Limpiar búsqueda"
                title="Limpiar búsqueda"
                className="notapp-picker-clear h-12 shrink-0 rounded-lg border border-gray-200 bg-white px-4 text-xs font-medium text-gray-600 transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                Borrar
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              {isLoading && <ListSkeleton rows={3} />}
              {items?.success === false && (
                <p className="text-center">
                  No se han podido cargar productos.
                </p>
              )}
              {itemRows.length > 0 && availableItems.length === 0 && (
                <p className="text-center">
                  Todos los productos encontrados ya están en la lista.
                </p>
              )}
              {itemRows.length === 0 && !isLoading && (
                <p className="text-center">No hay productos disponibles.</p>
              )}
              {availableItems.map((item) => {
                const quantity = quantities[item.id] || 1;
                const description = item.description?.trim();
                const itemImageUrl = item.image
                  ? `https://res.cloudinary.com/${
                      import.meta.env.VITE_NAME_CLOUDINARY
                    }/image/upload/f_auto,q_auto,w_500/${item.image}`
                  : "";
                const hasExtraInfo =
                  Boolean(item.price) ||
                  (item.supermarket && item.supermarket !== "CUALQUIERA") ||
                  item.categories?.length > 0;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col gap-2 rounded-lg border border-gray-200 bg-white p-2.5 shadow-sm transition hover:border-blue-200 hover:shadow-md"
                  >
                    <div className="flex gap-2.5">
                      {itemImageUrl ? (
                        <img
                          src={itemImageUrl}
                          alt={item.name}
                          className="h-16 w-16 shrink-0 rounded-lg object-cover sm:h-20 sm:w-20"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-gray-500 sm:h-20 sm:w-20">
                          <MdOutlineImage className="text-xl" />
                        </div>
                      )}

                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <h2 className="break-words text-base font-bold leading-tight text-gray-950">
                          {item.name}
                        </h2>
                        {description && (
                          <p className="break-words text-xs leading-snug text-gray-600">
                            {description}
                          </p>
                        )}
                        {hasExtraInfo && (
                          <div className="flex min-w-0 flex-wrap gap-1.5">
                            {item.price && (
                              <PillGenerical
                                category={`${item.price?.replace(".", ",")}€`}
                              />
                            )}
                            {item.supermarket &&
                              item.supermarket !== "CUALQUIERA" && (
                                <PillGenerical
                                  category={
                                    SUPERMARKET_LABELS[item.supermarket] ||
                                    item.supermarket
                                  }
                                />
                              )}
                            {item.categories?.map((category, index) => {
                              return (
                                <PillGenerical key={index} category={category} />
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 border-t border-gray-100 pt-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 p-1.5 sm:w-fit">
                        <span className="text-xs font-semibold text-gray-700">
                          Cantidad
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={quantity <= 1 || mutationAddItem.isPending}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-sm hover:bg-gray-100 disabled:pointer-events-none disabled:opacity-40"
                            aria-label="Restar unidad"
                            title="Restar unidad"
                            onClick={() => {
                              if (quantity > 1) {
                                setQuantities((prev) => ({
                                  ...prev,
                                  [item.id]: quantity - 1,
                                }));
                              }
                            }}
                          >
                            <MdOutlineRemove className="text-lg" />
                          </button>
                          <p className="min-w-8 text-center text-base font-bold leading-none text-gray-950">
                            {quantity}
                          </p>
                          <button
                            type="button"
                            disabled={mutationAddItem.isPending}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[color:var(--color-primary)] text-white shadow-sm hover:bg-blue-600 disabled:pointer-events-none disabled:opacity-50"
                            aria-label="Sumar unidad"
                            title="Sumar unidad"
                            onClick={() => {
                              setQuantities((prev) => ({
                                ...prev,
                                [item.id]: quantity + 1,
                              }));
                            }}
                          >
                            <MdAdd className="text-lg" />
                          </button>
                        </div>
                      </div>

                      <ButtonGeneral
                        className="flex w-full items-center justify-center gap-2 px-3 sm:w-auto"
                        loading={mutationAddItem.isPending}
                        onClick={() => {
                          mutationAddItem.mutate({
                            list_id,
                            item_id: item.id,
                            quantity,
                          });
                        }}
                      >
                        <MdOutlineAddShoppingCart className="text-lg" />
                        <span>Añadir</span>
                      </ButtonGeneral>
                    </div>
                  </article>
                );
              })}
              <Pagination
                elementParams={itemParams}
                setElementParams={setItemParams}
                dataParamsMutate={items}
              />
            </div>
          </div>
          {canCreateSearchedProduct && (
            <div className="sticky bottom-0 border-t border-gray-100 bg-white px-5 py-3">
              <ButtonGeneral
                className="w-full"
                onClick={() => setModalCreateProduct(true)}
              >
                {searchName
                  ? `Crear "${searchName}" y añadirlo`
                  : "Crear y añadir"}
              </ButtonGeneral>
            </div>
          )}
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
