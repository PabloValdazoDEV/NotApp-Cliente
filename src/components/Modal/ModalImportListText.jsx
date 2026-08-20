import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { IoMdClose } from "react-icons/io";
import {
  MdAutorenew,
  MdCheckCircle,
  MdContentCopy,
  MdErrorOutline,
  MdInfoOutline,
} from "react-icons/md";
import { addItemToList, updateItemList } from "../../api/list";
import { createMissingItemsForList, filterParamsItems } from "../../api/item";
import { useQuery } from "@tanstack/react-query";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import { ListSkeleton } from "../Skeleton/Skeleton";
import { getPaginatedRows } from "../../utils/pagination";
import { copyTextToClipboard } from "../../utils/clipboard";
import { buildProductsExportPrompt } from "../../utils/chatgpt";

const normalizeProductName = (value = "") =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");

const clampImportQuantity = (value) =>
  Math.max(Number.parseInt(value, 10) || 1, 1);

const getTextToParse = (value = "") => {
  const codeBlocks = [...value.matchAll(/```(?:text|txt|markdown|md)?\s*([\s\S]*?)```/gi)]
    .map((match) => match[1].trim())
    .filter(Boolean);

  return codeBlocks.length > 0 ? codeBlocks.join("\n") : value;
};

const parseImportLine = (line) => {
  const cleanLine = line
    .trim()
    .replace(/^[-*•]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/^\[[ xX]\]\s+/, "")
    .trim();

  if (!cleanLine || cleanLine.startsWith("#") || cleanLine.startsWith("```")) {
    return null;
  }

  const suffixQuantity = cleanLine.match(/^(.+?)\s*(?:x|×)\s*(\d+)$/i);
  if (suffixQuantity) {
    return {
      name: suffixQuantity[1].trim(),
      quantity: Math.max(Number(suffixQuantity[2]) || 1, 1),
    };
  }

  const prefixQuantity = cleanLine.match(/^(\d+)\s*(?:x|×)\s+(.+)$/i);
  if (prefixQuantity) {
    return {
      name: prefixQuantity[2].trim(),
      quantity: Math.max(Number(prefixQuantity[1]) || 1, 1),
    };
  }

  return {
    name: cleanLine,
    quantity: 1,
  };
};

const parseImportText = (value = "") => {
  const groupedItems = new Map();

  getTextToParse(value)
    .split("\n")
    .map(parseImportLine)
    .filter((item) => item?.name)
    .forEach((item) => {
      const key = normalizeProductName(item.name);
      const previousItem = groupedItems.get(key);

      groupedItems.set(key, {
        name: previousItem?.name || item.name,
        quantity: (previousItem?.quantity || 0) + item.quantity,
      });
    });

  return [...groupedItems.values()];
};

export default function ModalImportListText({
  hogar_id,
  homeName,
  list_id,
  existingItemIds = [],
  existingItemLists = [],
  onClickClosed,
  onImportFinished,
}) {
  const [textValue, setTextValue] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [missingItemsAction, setMissingItemsAction] = useState("skip");
  const [includeMissingItemImages, setIncludeMissingItemImages] = useState(false);
  const [selectedImportKeys, setSelectedImportKeys] = useState({});
  const [quantityOverrides, setQuantityOverrides] = useState({});

  const { data: items, isLoading, error } = useQuery({
    queryKey: ["itemsForTextImport", hogar_id],
    queryFn: () =>
      filterParamsItems({
        id_home: hogar_id,
        page: 1,
        pageSize: 1000,
      }),
  });

  const homeItems = getPaginatedRows(items);
  const existingIdsSet = useMemo(
    () => new Set(existingItemIds),
    [existingItemIds]
  );
  const existingItemListsByItemId = useMemo(() => {
    return new Map(
      existingItemLists
        .map((itemList) => [itemList.item_id || itemList.item?.id, itemList])
        .filter(([itemId]) => Boolean(itemId))
    );
  }, [existingItemLists]);
  const homeItemsByName = useMemo(() => {
    return new Map(
      homeItems.map((item) => [normalizeProductName(item.name), item])
    );
  }, [homeItems]);

  const parsedItems = useMemo(() => parseImportText(textValue), [textValue]);

  useEffect(() => {
    const validKeys = new Set(
      parsedItems.map((item) => normalizeProductName(item.name))
    );
    const removeStaleKeys = (current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => validKeys.has(key))
      );

    setSelectedImportKeys(removeStaleKeys);
    setQuantityOverrides(removeStaleKeys);
  }, [parsedItems]);

  const previewItems = useMemo(() => {
    return parsedItems.map((parsedItem) => {
      const importKey = normalizeProductName(parsedItem.name);
      const quantity = clampImportQuantity(
        quantityOverrides[importKey] || parsedItem.quantity
      );
      const selected = selectedImportKeys[importKey] ?? true;
      const matchedItem = homeItemsByName.get(normalizeProductName(parsedItem.name));
      const existingItemList = matchedItem
        ? existingItemListsByItemId.get(matchedItem.id)
        : null;
      const alreadyInList = matchedItem
        ? Boolean(existingItemList) || existingIdsSet.has(matchedItem.id)
        : false;
      const currentQuantity = existingItemList
        ? Math.max(Number(existingItemList.quantity) || 0, 0)
        : null;
      const targetQuantity = existingItemList
        ? currentQuantity + quantity
        : quantity;

      return {
        ...parsedItem,
        importKey,
        quantity,
        selected,
        item: matchedItem,
        itemList: existingItemList,
        currentQuantity,
        targetQuantity,
        status: !matchedItem
          ? "missing"
          : existingItemList
            ? "update"
            : alreadyInList
            ? "existing"
            : "ready",
      };
    });
  }, [
    existingIdsSet,
    existingItemListsByItemId,
    homeItemsByName,
    parsedItems,
    quantityOverrides,
    selectedImportKeys,
  ]);

  const selectedPreviewItems = previewItems.filter((item) => item.selected);
  const readyItems = selectedPreviewItems.filter((item) => item.status === "ready");
  const updateItems = selectedPreviewItems.filter((item) => item.status === "update");
  const existingItems = selectedPreviewItems.filter(
    (item) => item.status === "existing"
  );
  const missingItems = selectedPreviewItems.filter(
    (item) => item.status === "missing"
  );
  const selectedItemsCount = selectedPreviewItems.length;
  const allPreviewItemsSelected =
    previewItems.length > 0 && selectedItemsCount === previewItems.length;
  const shouldCreateMissingItems = missingItemsAction === "create";
  const missingItemsToApplyCount = shouldCreateMissingItems
    ? missingItems.length
    : 0;
  const itemsToApplyCount =
    readyItems.length + updateItems.length + missingItemsToApplyCount;
  const canImport = itemsToApplyCount > 0 && !isLoading && !isImporting;

  const togglePreviewItem = (importKey) => {
    setSelectedImportKeys((current) => ({
      ...current,
      [importKey]: !(current[importKey] ?? true),
    }));
  };

  const setAllPreviewItemsSelected = (selected) => {
    setSelectedImportKeys((current) => {
      const next = { ...current };
      previewItems.forEach((item) => {
        next[item.importKey] = selected;
      });
      return next;
    });
  };

  const updatePreviewItemQuantity = (importKey, value) => {
    setQuantityOverrides((current) => ({
      ...current,
      [importKey]: clampImportQuantity(value),
    }));
  };

  const onImportItems = async () => {
    if (!canImport) return;

    setIsImporting(true);
    const failedItems = [];
    const importWarnings = [];

    for (const previewItem of readyItems) {
      const response = await addItemToList({
        list_id,
        item_id: previewItem.item.id,
        quantity: previewItem.quantity,
      });

      if (response?.success === false) {
        failedItems.push(previewItem.name);
      }
    }

    for (const previewItem of updateItems) {
      const response = await updateItemList({
        item_list_id: previewItem.itemList.id,
        quantity: previewItem.targetQuantity,
      });

      if (response?.success === false) {
        failedItems.push(previewItem.name);
      }
    }

    let createdMissingItemsCount = 0;
    if (shouldCreateMissingItems && missingItems.length > 0) {
      const response = await createMissingItemsForList({
        hogar_id,
        list_id,
        include_images: includeMissingItemImages,
        items: missingItems.map((item) => ({
          name: item.name,
          quantity: item.quantity,
        })),
      });

      if (response?.success === false) {
        failedItems.push(...missingItems.map((item) => item.name));
      } else {
        if (response?.warning) importWarnings.push(response.warning);
        createdMissingItemsCount =
          response.item_lists_count || response.created_items_count || missingItems.length;
      }
    }

    setIsImporting(false);
    onImportFinished?.();

    if (failedItems.length > 0) {
      toast.error(`No se han podido importar ${failedItems.length} productos`);
      return;
    }

    const importSummary = [
      readyItems.length > 0 ? `${readyItems.length} añadidos` : "",
      updateItems.length > 0 ? `${updateItems.length} sumados` : "",
      createdMissingItemsCount > 0
        ? `${createdMissingItemsCount} creados y añadidos`
        : "",
    ]
      .filter(Boolean)
      .join(" y ");

    toast.success(`Productos importados: ${importSummary}`);
    importWarnings.forEach((warning) => toast(warning));
    onClickClosed?.();
  };

  const onCopyCatalogForChatGpt = async () => {
    if (homeItems.length === 0) {
      toast.error("Este hogar todavía no tiene productos para copiar");
      return;
    }

    try {
      await copyTextToClipboard(buildProductsExportPrompt(homeName, homeItems));
      toast.success("Catálogo copiado para ChatGPT");
    } catch {
      toast.error("No se ha podido copiar el catálogo");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-[680px] flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4">
          <h1 className="text-xl font-semibold tracking-tight text-gray-900">
            Pegar lista de compra
          </h1>
          <button
            type="button"
            className="rounded-full p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-500"
            onClick={onClickClosed}
          >
            <IoMdClose className="text-2xl" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          <div className="mb-3 flex flex-col gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-blue-900">
                ¿Quieres preparar la lista con ChatGPT?
              </p>
              <p className="mt-1 text-xs leading-snug text-blue-700">
                Copia tus productos para que ChatGPT te devuelva una lista preparada para pegar.
              </p>
            </div>
            <button
              type="button"
              onClick={onCopyCatalogForChatGpt}
              disabled={isLoading || homeItems.length === 0}
              className="flex shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MdContentCopy /> Copiar catálogo
            </button>
          </div>
          <textarea
            value={textValue}
            onChange={(event) => setTextValue(event.target.value)}
            className="min-h-40 w-full resize-y rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm outline-none transition focus:border-[color:var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary)]/20"
            placeholder={"Pega aquí la lista de ChatGPT:\nLeche x2\nPan x1\nHuevos x1"}
          />

          <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs font-bold sm:grid-cols-4">
            <div className="rounded-lg bg-green-50 px-2 py-2 text-green-700">
              {readyItems.length} para añadir
            </div>
            <div className="rounded-lg bg-cyan-50 px-2 py-2 text-cyan-700">
              {updateItems.length} para sumar
            </div>
            <div className="rounded-lg bg-blue-50 px-2 py-2 text-blue-700">
              {existingItems.length} ya están
            </div>
            <div className="rounded-lg bg-amber-50 px-2 py-2 text-amber-700">
              {missingItems.length} no encontrados
            </div>
          </div>

          {isLoading && (
            <div className="mt-4">
              <ListSkeleton rows={3} />
            </div>
          )}

          {error && (
            <p className="mt-4 text-center text-sm text-red-500">
              No se han podido cargar los productos del hogar.
            </p>
          )}

          {!isLoading && previewItems.length === 0 && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-gray-50 p-3 text-sm text-gray-600">
              <MdInfoOutline className="mt-0.5 shrink-0 text-lg" />
              <p>
                Pega una línea por producto. Puedes usar cantidades como
                Leche x2.
              </p>
            </div>
          )}

          {previewItems.length > 0 && (
            <div className="mt-4 flex flex-col gap-2">
              {missingItems.length > 0 && (
                <div className="mb-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm font-bold text-amber-900">
                    Hay {missingItems.length} productos no encontrados
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setMissingItemsAction("skip")}
                      className={`rounded-lg border px-3 py-2 text-sm font-bold transition ${
                        !shouldCreateMissingItems
                          ? "border-amber-500 bg-white text-amber-800"
                          : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-white"
                      }`}
                    >
                      No crear ni añadir
                    </button>
                    <button
                      type="button"
                      onClick={() => setMissingItemsAction("create")}
                      className={`rounded-lg border px-3 py-2 text-sm font-bold transition ${
                        shouldCreateMissingItems
                          ? "border-amber-500 bg-white text-amber-800"
                          : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-white"
                      }`}
                    >
                      Crear y añadir
                    </button>
                  </div>
                  {shouldCreateMissingItems && (
                    <div className="mt-2 flex flex-col gap-2">
                      <label className="flex cursor-pointer items-start gap-2 text-xs leading-snug text-amber-800">
                        <input
                          type="checkbox"
                          checked={includeMissingItemImages}
                          onChange={(event) =>
                            setIncludeMissingItemImages(event.target.checked)
                          }
                          className="mt-0.5 h-4 w-4 accent-amber-600"
                        />
                        <span>
                          Buscar fotos automáticamente al crearlos. Puede tardar
                          más y depende del límite del hogar.
                        </span>
                      </label>
                      <p className="text-xs leading-snug text-amber-700">
                        Se crearán como productos del hogar y se añadirán a esta lista.
                      </p>
                    </div>
                  )}
                </div>
              )}
              <div className="mb-1 flex flex-col gap-2 rounded-lg bg-gray-50 p-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs font-semibold text-gray-600">
                  {selectedItemsCount} de {previewItems.length} seleccionados
                </span>
                <button
                  type="button"
                  onClick={() => setAllPreviewItemsSelected(!allPreviewItemsSelected)}
                  className="h-9 rounded-lg border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 transition hover:bg-gray-100"
                >
                  {allPreviewItemsSelected ? "No importar ninguno" : "Seleccionar todos"}
                </button>
              </div>
              {previewItems.map((previewItem) => {
                const disabledStyle = previewItem.selected ? "" : "opacity-50";

                return (
                  <article
                    key={previewItem.importKey}
                    className={`flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between ${disabledStyle}`}
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={previewItem.selected}
                        onChange={() => togglePreviewItem(previewItem.importKey)}
                        className="mt-1 h-4 w-4 shrink-0 accent-(--color-primary)"
                      />
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-bold text-gray-950">
                          {previewItem.item?.name || previewItem.name}
                        </span>
                        {previewItem.status === "ready" && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-1 text-xs font-bold text-green-700">
                            <MdCheckCircle /> Listo
                          </span>
                        )}
                        {previewItem.status === "existing" && (
                          <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700">
                            Ya está
                          </span>
                        )}
                        {previewItem.status === "update" && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2 py-1 text-xs font-bold text-cyan-700">
                            <MdAutorenew /> {previewItem.currentQuantity} +{" "}
                            {previewItem.quantity} = {previewItem.targetQuantity}
                          </span>
                        )}
                        {previewItem.status === "missing" && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                            <MdErrorOutline />{" "}
                            {shouldCreateMissingItems ? "Crear" : "No encontrado"}
                          </span>
                        )}
                      </span>
                    </label>
                    <label className="flex items-center justify-between gap-2 sm:justify-end">
                      <span className="text-xs font-semibold text-gray-600">
                        Cantidad
                      </span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={previewItem.quantity}
                        onChange={(event) =>
                          updatePreviewItemQuantity(
                            previewItem.importKey,
                            event.target.value
                          )
                        }
                        disabled={!previewItem.selected || isImporting}
                        className="h-9 w-20 rounded-lg border border-gray-200 bg-white px-2 text-center text-sm font-bold text-gray-950 outline-none transition focus:border-[color:var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary)]/20 disabled:bg-gray-100"
                      />
                    </label>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-t border-gray-100 px-5 py-4 sm:flex-row sm:justify-end">
          <ButtonSecondary
            type="button"
            className="w-full sm:w-fit"
            onClick={() => {
              setTextValue("");
              setIncludeMissingItemImages(false);
              setSelectedImportKeys({});
              setQuantityOverrides({});
            }}
            disabled={!textValue || isImporting}
          >
            Borrar
          </ButtonSecondary>
          <ButtonGeneral
            type="button"
            className="w-full sm:w-fit"
            loading={isImporting}
            onClick={onImportItems}
            disabled={!canImport}
          >
            Importar {itemsToApplyCount}
          </ButtonGeneral>
        </div>
      </div>
    </div>
  );
}
