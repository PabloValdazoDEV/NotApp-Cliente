import ModalFrame from "./ModalFrame";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import useFilePreview from "../../hooks/useFilePreview";
import { useEffect, useId, useRef, useState } from "react";
import { deleteItem, postItem, searchItemImages, updateItem } from "../../api/item";
import { useParams } from "react-router";
import ModalGeneral from "./ModalGeneral";
import toast from "react-hot-toast";
import { PhotoPicker, SheetGroup, SheetRow } from "../Sheet/SheetParts";
import { CATEGORY_LABELS } from "../../constants/categories";
import { SUPERMARKET_LABELS } from "../../constants/supermarkets";
import { productPlaceholder } from "../../utils/productPlaceholder";
import { FiChevronDown } from "react-icons/fi";

const MAX_CATEGORIES = 2;
const VISIBLE_CATEGORIES = 6;

const getImageSearchRows = (response) => {
  const rows = Array.isArray(response)
    ? response
    : response?.images ||
      response?.results ||
      response?.items ||
      response?.data?.images ||
      response?.data?.results ||
      response?.data?.items ||
      response?.value ||
      [];

  return rows
    .map((image) => {
      if (typeof image === "string") {
        return { url: image, thumbnailUrl: image, title: "Imagen sugerida" };
      }

      const url =
        image.url ||
        image.imageUrl ||
        image.originalUrl ||
        image.link ||
        image.contentUrl ||
        image.src;
      const thumbnailUrl =
        image.thumbnailUrl ||
        image.thumbnail ||
        image.thumbnailLink ||
        image.image?.thumbnailLink ||
        image.image?.thumbnailUrl ||
        image.thumbnail?.src ||
        url;

      return {
        ...image,
        url,
        thumbnailUrl,
        title: image.title || image.name || "Imagen sugerida",
      };
    })
    .filter((image) => image.url);
};

const normalizeImageUrl = (url) => {
  try {
    const parsedUrl = new URL(url);
    parsedUrl.hash = "";
    parsedUrl.search = "";
    return parsedUrl.toString();
  } catch {
    return url;
  }
};

const mergeUniqueImageRows = (currentRows, nextRows) => {
  const currentUrls = new Set(
    currentRows.map((image) => normalizeImageUrl(image.url))
  );
  return [
    ...currentRows,
    ...nextRows.filter((image) => !currentUrls.has(normalizeImageUrl(image.url))),
  ];
};

const isRecurringValue = (value) =>
  value === true || value === "true" || value === 1 || value === "1";

export default function ModalItem({
  onClickClosed,
  data,
  initialName = "",
  onCreated,
  imageOnly = false,
}) {
  const queryClient = useQueryClient();
  const [categories, setCategories] = useState({
    first: data?.categories?.[0] || null,
    second: data?.categories?.[1] || null,
    third: data?.categories?.[2] || null,
  });
  const [supermarket, setSupermarket] = useState(
    data?.supermarket || "CUALQUIERA"
  );

  const { hogar_id } = useParams();
  const [modalDelete, setModalDelete] = useState(false);
  const [loadingAnimation, setLoadingAnimation] = useState(false);
  const [imageRemoved, setImageRemoved] = useState(false);
  const [selectedImageUrl, setSelectedImageUrl] = useState("");
  const [imageSearchRows, setImageSearchRows] = useState([]);
  const [connectionInfo, setConnectionInfo] = useState({
    isOnline: navigator.onLine,
    effectiveType: navigator.connection?.effectiveType || "",
    saveData: Boolean(navigator.connection?.saveData),
  });
  const lastImageSearchCriteriaRef = useRef("");
  const imageSearchAttemptRef = useRef(0);

  const formId = useId();
  const [showAllCategories, setShowAllCategories] = useState(false);
  const {
    handleSubmit,
    register,
    formState: { errors, dirtyFields },
    watch,
    setValue,
  } = useForm({
    defaultValues: {
      name: data?.name || initialName,
      price: data?.price ?? "",
      description: data?.description || "",
      is_recurring: isRecurringValue(data?.is_recurring),
    },
  });


  useEffect(() => {
    const connection =
      navigator.connection || navigator.mozConnection || navigator.webkitConnection;

    const updateConnectionInfo = () => {
      setConnectionInfo({
        isOnline: navigator.onLine,
        effectiveType: connection?.effectiveType || "",
        saveData: Boolean(connection?.saveData),
      });
    };

    window.addEventListener("online", updateConnectionInfo);
    window.addEventListener("offline", updateConnectionInfo);
    connection?.addEventListener?.("change", updateConnectionInfo);

    return () => {
      window.removeEventListener("online", updateConnectionInfo);
      window.removeEventListener("offline", updateConnectionInfo);
      connection?.removeEventListener?.("change", updateConnectionInfo);
    };
  }, []);

  const mutation = useMutation({
    mutationFn: postItem,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message || "Error al crear el producto!");
        setLoadingAnimation(false);
        return;
      }

      toast.success(response?.message || "Producto creado correctamente!");
      onCreated?.(response?.item);
      setLoadingAnimation(false);
      onClickClosed();
      queryClient.invalidateQueries();
    },
    onError: () => {
      toast.error("Error al crear el producto!");
    },
    onSettled: () => {
      setLoadingAnimation(false);
    },
  });
  const mutationUpdate = useMutation({
    mutationFn: updateItem,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message || "Error al actualizar el producto!");
        return;
      }

      toast.success("Producto actualizado correctamente!");
      setLoadingAnimation(false);
      setImageRemoved(false);
      onClickClosed();
      queryClient.invalidateQueries();
    },
    onError: () => {
      toast.error("Error al actualizar el producto!");
    },
    onSettled: () => {
      setLoadingAnimation(false);
    },
  });

  const mutationDelete = useMutation({
    mutationFn: deleteItem,
    onSuccess: () => {
      toast("Producto borrado correctamente!", {
        icon: "🗑️",
      });
      onClickClosed();
      setImageRemoved(false);
      queryClient.invalidateQueries();
    },
    onError: () => {
      toast.error("Error al borrar el producto!");
    },
  });

  const {
    data: imageSearchData,
    isPending: isSearchingImages,
    mutate: mutateSearchImages,
    reset: resetImageSearch,
  } = useMutation({
    mutationFn: searchItemImages,
    onSuccess: (response, variables = {}) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      const nextRows = getImageSearchRows(response);
      const currentUrls = new Set(
        imageSearchRows.map((image) => normalizeImageUrl(image.url))
      );
      const hasNewRows = nextRows.some(
        (image) => !currentUrls.has(normalizeImageUrl(image.url))
      );

      if (nextRows.length === 0) {
        toast("No se han encontrado imágenes para este producto");
        return;
      }

      if (!hasNewRows && (variables.__retryCount || 0) < 2) {
        const nextAttempt = (variables.searchAttempt || 0) + 1;
        imageSearchAttemptRef.current = nextAttempt;
        mutateSearchImages({
          ...variables,
          excludedImageUrls: [
            ...(variables.excludedImageUrls || []),
            ...nextRows.map((image) => image.url),
          ],
          page: (variables.page || 1) + 1,
          offset: (variables.offset || 0) + 6,
          searchAttempt: nextAttempt,
          refresh: Date.now(),
          __retryCount: (variables.__retryCount || 0) + 1,
        });
        return;
      }

      setImageSearchRows((currentRows) => {
        const mergedRows = mergeUniqueImageRows(currentRows, nextRows);

        if (mergedRows.length === currentRows.length) {
          toast("No se han encontrado fotos nuevas");
        }

        return mergedRows;
      });
    },
    onError: () => {
      toast.error("No se han podido buscar imágenes");
    },
  });

  const onSubmitDteleteItem = () => {
    mutationDelete.mutate(data.id);
  };

  const onSubmit = (dataFrom) => {
    if (loadingAnimation) return;

    if (data) {
      const categoriesToSave = imageOnly
        ? data.categories || []
        : [categories.first, categories.second, categories.third];
      const formData = {
        ...(imageOnly
          ? {
              name: data.name,
              price: data.price || "",
              description: data.description || "",
              is_recurring: isRecurringValue(data.is_recurring),
            }
          : dataFrom),
        item_id: data.id,
        file: dataFrom?.file?.[0] ? dataFrom?.file?.[0] : null,
        imageUrl:
          !dataFrom?.file?.[0] && !imageRemoved ? selectedImageUrl : "",
        categories: categoriesToSave,
        supermarket: imageOnly ? data.supermarket || "CUALQUIERA" : supermarket,
        imageDelete: imageRemoved,
      };
      setLoadingAnimation(true);
      mutationUpdate.mutate(formData);
    } else {
      const formData = {
        ...dataFrom,
        hogar_id: hogar_id,
        file: imageRemoved ? null : dataFrom?.file?.[0],
        imageUrl:
          !dataFrom?.file?.[0] && !imageRemoved ? selectedImageUrl : "",
        categories: [categories.first, categories.second, categories.third],
        supermarket,
      };
      setLoadingAnimation(true);
      mutation.mutate(formData);
    }
  };

  const watchedFile = watch("file");

  useEffect(() => {
    setImageRemoved(false);
    if (watchedFile?.length) {
      setSelectedImageUrl("");
    }
  }, [watchedFile]);

  const [file] = watch(["file"]);
  const watchedName = watch("name");
  const watchedDescription = watch("description");
  const [filePreview] = useFilePreview(file);
  const currentImageSearchKey = JSON.stringify({
    name: (watchedName || "").trim(),
    description: (watchedDescription || "").trim(),
    categories: [categories.first, categories.second, categories.third].filter(
      Boolean
    ),
    supermarket,
  });
  const hasSearchedImages = Boolean(imageSearchData) || imageSearchRows.length > 0;
  const hasPoorConnection =
    !connectionInfo.isOnline ||
    connectionInfo.saveData ||
    ["slow-2g", "2g"].includes(connectionInfo.effectiveType);
  const visibleImageUrl =
    !imageRemoved && filePreview
      ? filePreview
      : !imageRemoved && selectedImageUrl
        ? selectedImageUrl
        : !imageRemoved && data?.image
          ? `https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_700/${data.image}`
          : "";

  useEffect(() => {
    if (!lastImageSearchCriteriaRef.current) return;
    if (currentImageSearchKey === lastImageSearchCriteriaRef.current) return;

    resetImageSearch();
    lastImageSearchCriteriaRef.current = "";
    imageSearchAttemptRef.current = 0;
    setSelectedImageUrl("");
    setImageSearchRows([]);
  }, [currentImageSearchKey, resetImageSearch]);

  const onSearchImages = () => {
    const name = (watchedName || "").trim();
    const description = (watchedDescription || "").trim();

    if (!name && !description) {
      toast.error("Escribe un nombre o una descripción para buscar imágenes");
      return;
    }

    lastImageSearchCriteriaRef.current = currentImageSearchKey;
    const searchAttempt = hasSearchedImages
      ? imageSearchAttemptRef.current + 1
      : 0;
    imageSearchAttemptRef.current = searchAttempt;
    mutateSearchImages({
      name,
      description,
      supermarket,
      categories: [categories.first, categories.second, categories.third].filter(
        Boolean
      ),
      excludedImageUrls: [
        ...imageSearchRows.map((image) => image.url),
        selectedImageUrl,
        visibleImageUrl,
      ].filter(Boolean),
      page: searchAttempt + 1,
      offset: imageSearchRows.length,
      limit: 6,
      searchAttempt,
      avoidDuplicates: true,
      refresh: Date.now(),
      __retryCount: 0,
    });
  };

  const selectedCategories = [categories.first, categories.second, categories.third].filter(Boolean);
  const originalCategories = (data?.categories || []).filter(Boolean);
  const toggleCategory = (value) => {
    let next;
    if (selectedCategories.includes(value)) next = selectedCategories.filter((category) => category !== value);
    else if (selectedCategories.length >= MAX_CATEGORIES) { toast(`Elige como máximo ${MAX_CATEGORIES} categorías. Quita una para cambiarla.`, { id: "max-categories" }); return; }
    else next = [...selectedCategories, value];
    setCategories({ first: next[0] || null, second: next[1] || null, third: next[2] || null });
  };
  const categoryEntries = Object.entries(CATEGORY_LABELS);
  const visibleCategories = showAllCategories
    ? categoryEntries
    : [...categoryEntries.filter(([value]) => selectedCategories.includes(value)), ...categoryEntries.filter(([value]) => !selectedCategories.includes(value))].slice(0, Math.max(VISIBLE_CATEGORIES, selectedCategories.length));
  const isDirty = Object.keys(dirtyFields).some((field) => field !== "file");
  const hasChanges = !data || isDirty || Boolean(file?.length) || Boolean(selectedImageUrl) || imageRemoved ||
    supermarket !== (data?.supermarket || "CUALQUIERA") ||
    selectedCategories.join("|") !== originalCategories.join("|");
  const placeholder = productPlaceholder({ name: watchedName || data?.name, categories: selectedCategories });
  const title = imageOnly ? `Foto de ${data?.name}` : data ? data.name : "Nuevo producto";

  return (
    <>
      {!modalDelete && (
        <ModalFrame
          title={title}
          onClose={onClickClosed}
          busy={loadingAnimation}
          sheet
          detent={imageOnly ? undefined : "expand"}
          className="rd-product-sheet"
          action={{ label: data ? "Guardar" : "Añadir", busyLabel: "Guardando…", form: formId, disabled: !hasChanges }}
        >
          <form id={formId} onSubmit={handleSubmit(onSubmit)} className="rd-sheet-form" noValidate>
            <div data-tour="product-image-search">
              <PhotoPicker
                id="product-image"
                register={register}
                setValue={setValue}
                imageUrl={visibleImageUrl}
                onRemove={() => { setImageRemoved(true); setSelectedImageUrl(""); }}
                onSearch={onSearchImages}
                fallback={<span className="rd-pp-letter" style={placeholder.style}>{placeholder.letter}</span>}
              />
            </div>
            {(isSearchingImages || imageSearchRows.length > 0) && (
              <SheetGroup
                title="Fotos de internet"
                hint={hasPoorConnection ? "Tu conexión parece lenta: la búsqueda puede tardar." : "Toca una para usarla. Se guarda al pulsar «Guardar»."}
              >
                {imageSearchRows.length > 0 ? (
                  <div className="rd-web-photos">
                    {imageSearchRows.slice(-6).map((image) => {
                      const isSelected = selectedImageUrl === image.url;
                      return (
                        <button type="button" key={image.url} aria-pressed={isSelected} onClick={() => { setImageRemoved(false); setSelectedImageUrl(image.url); }}>
                          <img src={image.thumbnailUrl} alt={image.title} />
                        </button>
                      );
                    })}
                  </div>
                ) : <p className="rd-sg-empty">Buscando fotos…</p>}
                {imageSearchRows.length > 0 && <button type="button" className="rd-sr rd-sr-link" onClick={onSearchImages} disabled={isSearchingImages}>{isSearchingImages ? "Buscando…" : "Buscar otras fotos"}</button>}
              </SheetGroup>
            )}

            {!imageOnly && (
              <>
                <SheetGroup>
                  <SheetRow label="Nombre" htmlFor="name" error={errors.name}>
                    <input id="name" type="text" placeholder="Obligatorio" autoComplete="off" {...register("name", { required: true, validate: (value) => value.trim().length > 0 })} />
                  </SheetRow>
                  <SheetRow label="Descripción" htmlFor="description">
                    <textarea id="description" rows={1} placeholder="Marca, tamaño…" {...register("description")} />
                  </SheetRow>
                  <SheetRow label="Precio" htmlFor="price">
                    <input id="price" type="number" inputMode="decimal" step="0.01" min="0" placeholder="Opcional" {...register("price")} />
                    <span className="rd-sr-suffix">€</span>
                  </SheetRow>
                </SheetGroup>
                {errors.name && <p className="rd-sg-error" role="alert">Escribe el nombre del producto.</p>}

                <SheetGroup title={`Categorías · hasta ${MAX_CATEGORIES}`}>
                  <div className="rd-cat-chips">
                    {visibleCategories.map(([value, label]) => (
                      <button type="button" key={value} className="rd-chip" aria-pressed={selectedCategories.includes(value)} onClick={() => toggleCategory(value)}>{label}</button>
                    ))}
                    {!showAllCategories && <button type="button" className="rd-chip rd-chip-more" onClick={() => setShowAllCategories(true)}>Más…</button>}
                  </div>
                </SheetGroup>

                <SheetGroup>
                  <SheetRow label="Supermercado" htmlFor="supermarket">
                    <select id="supermarket" value={supermarket} onChange={(event) => setSupermarket(event.target.value)}>
                      {Object.entries(SUPERMARKET_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <FiChevronDown className="rd-sr-chev" aria-hidden="true" />
                  </SheetRow>
                  <label className="rd-sr rd-sr-toggle" htmlFor="is_recurring">
                    <span className="rd-sr-text"><b>Producto habitual</b><small>Se añade solo al crear una lista con tus productos habituales.</small></span>
                    <input id="is_recurring" type="checkbox" role="switch" className="rd-switch" {...register("is_recurring")} />
                  </label>
                </SheetGroup>

                {data && <SheetGroup><button type="button" className="rd-sr rd-sr-danger" onClick={() => setModalDelete(true)}>Eliminar producto</button></SheetGroup>}
              </>
            )}
          </form>
        </ModalFrame>
      )}
      {modalDelete && (
        <ModalGeneral
          titulo={`Borrar ${data?.name}`}
          text="Se eliminará este producto del hogar y dejará de estar disponible para nuevas listas."
          textBtnGreen="Cancelar"
          textBtnRed="Borrar"
          onClickGreen={() => {
            setModalDelete(false);
          }}
          onClickRed={() => {
            onSubmitDteleteItem();
          }}
        />
      )}
    </>
  );
}
