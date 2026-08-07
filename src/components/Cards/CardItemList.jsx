import { BiCartDownload } from "react-icons/bi";
import PillGenerical from "../Pill/PillGenerical";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import { LuSearchX } from "react-icons/lu";
import { BsCartCheckFill } from "react-icons/bs";
import { SUPERMARKET_LABELS } from "../../constants/supermarkets";
import { useState } from "react";
import { IoMdClose } from "react-icons/io";
import { FaCamera, FaExpand } from "react-icons/fa6";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { updateItem } from "../../api/item";
import {
  MdAdd,
  MdDeleteOutline,
  MdOutlineEdit,
  MdOutlineRemove,
} from "react-icons/md";


export default function CardItemList({
  dataProv,
  type,
  onDelete,
  onEdit,
  onImageClick,
  onQuantityChange,
  onPurchasedQuantityChange,
  onItemUpdated,
  loading = false,
  pending = false,
}) {
  const [showImageModal, setShowImageModal] = useState(false);
  const [showPartialModal, setShowPartialModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const quantity = dataProv?.quantity || 1;
  const purchasedQuantity = dataProv?.purchased_quantity || 0;
  const status = dataProv?.status || (dataProv?.check_take ? "FOUND" : "PENDING");
  const checked = status === "FOUND";
  const notFound = status === "NOT_FOUND";
  const partial = purchasedQuantity > 0 && purchasedQuantity < quantity;
  const missingQuantity = Math.max(quantity - purchasedQuantity, 0);
  const missingQuantityLabel =
    missingQuantity === 1
      ? "Falta 1 unidad"
      : `Faltan ${missingQuantity} unidades`;
  const product = dataProv?.item;
  const productDescription = product?.description?.trim();
  const productImageUrl = product?.image
    ? `https://res.cloudinary.com/${
        import.meta.env.VITE_NAME_CLOUDINARY
      }/image/upload/f_auto,q_auto,w_900/${product.image}`
    : "";
  const foundQuantityLabel = `${purchasedQuantity} de ${quantity}`;
  const statusButtonLabel = checked
    ? "Todo encontrado"
    : notFound
      ? "Nada encontrado"
      : partial
        ? foundQuantityLabel
        : "Registrar";
  const shoppingSummaryLabel = checked
    ? "Todo encontrado"
    : notFound
      ? "Nada encontrado"
      : `Comprado: ${foundQuantityLabel}`;

  const mutationUploadImage = useMutation({
    mutationFn: updateItem,
    onSuccess: (response) => {
      if (response.success === false) {
        toast.error(response.message);
        return;
      }

      toast.success("Foto del producto actualizada");
      setSelectedFile(null);
      setShowImageModal(false);
      onItemUpdated?.(response.item);
    },
    onError: () => {
      toast.error("Error al subir la foto");
    },
  });

  const handleUploadImage = () => {
    if (!selectedFile || !product) {
      toast.error("Selecciona una foto");
      return;
    }

    const connection =
      navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const isBadConnection =
      !navigator.onLine ||
      connection?.saveData ||
      ["slow-2g", "2g"].includes(connection?.effectiveType);

    if (isBadConnection) {
      toast.error(
        "La conexión parece mala. No recomendamos subir imágenes ahora mismo."
      );
      return;
    }

    mutationUploadImage.mutate({
      item_id: product.id,
      name: product.name,
      price: product.price || "",
      description: product.description || "",
      categories: product.categories || [],
      supermarket: product.supermarket || "CUALQUIERA",
      file: selectedFile,
      imageDelete: false,
    });
  };

  if(type === "do"){
    const categories = dataProv.item.categories || [];
    const hasExtraInfo =
      Boolean(dataProv.item.price) ||
      (dataProv.item.supermarket &&
        dataProv.item.supermarket !== "CUALQUIERA") ||
      categories.length > 0;
    const statusStyle = checked
      ? "bg-blue-50 text-blue-700"
      : notFound
        ? "bg-red-50 text-red-700"
        : partial
          ? "bg-amber-50 text-amber-700"
          : "bg-gray-100 text-gray-700";

return (
    <>
      <article
        className={`flex w-full flex-col gap-2 rounded-lg border border-gray-200 bg-white p-2.5 shadow-sm transition hover:border-blue-200 hover:shadow-md sm:p-3 ${
          status !== "PENDING" ? "opacity-60" : ""
        }`}
      >
        <div className="flex gap-2.5">
          {dataProv.item.image && (
            <button
              type="button"
              onClick={() => setShowImageModal(true)}
              className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-100 sm:h-20 sm:w-20"
              title="Ver foto"
              aria-label="Ver foto del producto"
            >
              <img
                src={productImageUrl}
                alt={dataProv.item.name}
                className="h-full w-full object-cover"
              />
              <span className="absolute inset-0 hidden items-center justify-center bg-black/30 text-white group-hover:flex">
                <FaExpand />
              </span>
            </button>
          )}
          {!dataProv.item.image && (
            <button
              type="button"
              onClick={() => setShowImageModal(true)}
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-gray-500 hover:border-(--color-primary) hover:text-(--color-primary) sm:h-20 sm:w-20"
              title="Añadir foto"
              aria-label="Añadir foto del producto"
            >
              <FaCamera className="text-xl" />
            </button>
          )}

          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h2 className="break-words text-sm font-bold leading-tight text-gray-950 sm:text-base">
                  {dataProv.item.name}
                </h2>
                {productDescription && (
                  <p className="mt-0.5 break-words text-xs leading-snug text-gray-600 sm:text-sm">
                    {productDescription}
                  </p>
                )}
              </div>
              <span
                className={`w-fit shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold sm:text-xs ${statusStyle}`}
              >
                {shoppingSummaryLabel}
              </span>
            </div>

            {hasExtraInfo && (
              <div className="flex min-w-0 flex-wrap gap-1.5">
                {dataProv.item.price && (
                  <PillGenerical
                    category={`${dataProv.item.price?.replace(".", ",")}€`}
                  />
                )}
                {dataProv.item.supermarket &&
                  dataProv.item.supermarket !== "CUALQUIERA" && (
                    <PillGenerical
                      category={
                        SUPERMARKET_LABELS[dataProv.item.supermarket] ||
                        dataProv.item.supermarket
                      }
                    />
                  )}
                {categories.map((category, index) => {
                  return <PillGenerical key={index} category={category} />;
                })}
              </div>
            )}
            {partial && (
              <p className="text-xs font-semibold text-amber-600">
                {missingQuantityLabel}
              </p>
            )}
            {pending && (
              <p className="text-xs font-semibold text-amber-600">
                Pendiente de sincronizar
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-gray-100 pt-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 p-1.5 sm:w-fit">
            <span className="text-xs font-semibold text-gray-700">
              Cantidad
            </span>
            <span className="min-w-8 rounded-md bg-white px-2 py-0.5 text-center text-sm font-bold text-gray-950 shadow-sm">
              {quantity}
            </span>
          </div>

          <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:justify-end">
            <button
              type="button"
              data-tour="shopping-register-status"
              onClick={() => setShowPartialModal(true)}
              className={`flex h-9 items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold text-white shadow-sm transition hover:scale-105 sm:min-w-32 sm:text-sm ${
                checked
                  ? "bg-blue-600"
                  : notFound
                    ? "bg-red-500"
                    : "bg-[color:var(--color-primary)]"
              }`}
            >
              {checked ? (
                <BsCartCheckFill className="text-lg" />
              ) : notFound ? (
                <LuSearchX className="text-lg" />
              ) : (
                <BiCartDownload className="text-lg" />
              )}
              <span>{statusButtonLabel}</span>
            </button>
            <ButtonSecondary
              type="button"
              className="h-9 px-3 text-xs sm:text-sm"
              onClick={() => onEdit?.(dataProv.item)}
            >
              <span className="flex items-center justify-center gap-1">
                <MdOutlineEdit /> Editar
              </span>
            </ButtonSecondary>
          </div>
        </div>
      </article>
      {showPartialModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-4">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-gray-900">
                  {dataProv.item.name}
                </h2>
                <p className="text-sm text-gray-500">
                  Indica cuántas unidades has encontrado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPartialModal(false)}
                className="rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                aria-label="Cerrar"
              >
                <IoMdClose size={22} />
              </button>
            </div>
            <div className="p-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Array.from({ length: quantity + 1 }, (_, amount) => {
                  const label =
                    amount === 0
                      ? "Nada encontrado"
                      : amount === quantity
                        ? "Todo encontrado"
                        : `${amount} de ${quantity}`;
                  const isSelected = purchasedQuantity === amount;
                  const optionStyle =
                    amount === 0
                      ? isSelected
                        ? "border-red-500 bg-red-500 text-white"
                        : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                      : amount === quantity
                        ? isSelected
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                        : isSelected
                          ? "border-(--color-primary) bg-(--color-primary) text-white"
                          : "border-gray-200 bg-white text-gray-800 hover:bg-gray-100";

                  return (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => {
                        onPurchasedQuantityChange?.(
                          dataProv,
                          amount,
                          amount < quantity ? "NOT_FOUND" : "FOUND"
                        );
                        setShowPartialModal(false);
                      }}
                      className={`min-h-14 rounded-lg border px-3 py-3 text-sm font-bold leading-tight transition ${optionStyle}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-3">
                <ButtonGeneral
                  type="button"
                  className="bg-amber-500 hover:bg-amber-500"
                  onClick={() => {
                    onPurchasedQuantityChange?.(dataProv, 0, "PENDING");
                    setShowPartialModal(false);
                  }}
                >
                  Marcar como pendiente
                </ButtonGeneral>
                <ButtonGeneral
                  type="button"
                  className="bg-gray-500 hover:bg-gray-500"
                  onClick={() => setShowPartialModal(false)}
                >
                  Cancelar
                </ButtonGeneral>
              </div>
            </div>
          </div>
        </div>
      )}
      {showImageModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-900/70 p-4 backdrop-blur-sm">
          <div className="relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-4">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-gray-900">
                  {dataProv.item.name}
                </h2>
                <p className="text-sm text-gray-500">Foto del producto</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setShowImageModal(false);
                }}
                className="rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                aria-label="Cerrar"
              >
                <IoMdClose size={24} />
              </button>
            </div>

            <div className="flex flex-col gap-4 overflow-y-auto p-4">
              {productImageUrl && (
                <img
                  src={productImageUrl}
                  alt={dataProv.item.name}
                  className="max-h-[65vh] w-full rounded-xl object-contain"
                />
              )}
              {!productImageUrl && (
                <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 px-4 text-center">
                  <FaCamera className="mb-3 text-4xl text-gray-500" />
                  <span className="text-sm font-semibold text-gray-800">
                    Añade una foto del producto
                  </span>
                </div>
              )}
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium text-gray-700">
                  {productImageUrl ? "Cambiar foto" : "Subir foto"}
                </p>
                <div className="flex flex-wrap gap-2">
                  <label
                    htmlFor={`product-camera-${dataProv.item.id}`}
                    className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
                  >
                    Hacer foto
                  </label>
                  <label
                    htmlFor={`product-gallery-${dataProv.item.id}`}
                    className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
                  >
                    Galería
                  </label>
                </div>
                {selectedFile && (
                  <span className="w-fit rounded-md bg-blue-50 px-3 py-1 text-sm text-blue-700">
                    {selectedFile.name}
                  </span>
                )}
                <input
                  id={`product-camera-${dataProv.item.id}`}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(event) => {
                    setSelectedFile(event.target.files?.[0] || null);
                  }}
                />
                <input
                  id={`product-gallery-${dataProv.item.id}`}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    setSelectedFile(event.target.files?.[0] || null);
                  }}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 p-4">
              <ButtonGeneral
                type="button"
                className="bg-gray-500 hover:bg-gray-500"
                onClick={() => {
                  setSelectedFile(null);
                  setShowImageModal(false);
                }}
              >
                Cancelar
              </ButtonGeneral>
              <ButtonGeneral
                type="button"
                loading={mutationUploadImage.isPending}
                onClick={handleUploadImage}
              >
                Guardar foto
              </ButtonGeneral>
            </div>
          </div>
        </div>
      )}
    </>
  );
  }

  
if(type === "add"){
  return (
    <article className="flex w-full flex-col gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-sm transition hover:border-blue-200 hover:shadow-md sm:p-4">
      <div className="flex gap-3">
        {dataProv.item.image ? (
          <button
            type="button"
            onClick={() => onImageClick?.(dataProv.item)}
            className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-gray-100 sm:h-28 sm:w-28"
            title="Editar imagen"
            aria-label="Editar imagen del producto"
          >
            <img
              src={productImageUrl}
              alt={dataProv.item.name}
              className="h-full w-full object-cover"
            />
            <span className="absolute inset-0 hidden items-center justify-center bg-black/30 text-white group-hover:flex">
              <FaExpand />
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onImageClick?.(dataProv.item)}
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-gray-500 hover:border-(--color-primary) hover:text-(--color-primary) sm:h-28 sm:w-28"
            title="Añadir imagen"
            aria-label="Añadir imagen del producto"
          >
            <FaCamera className="text-2xl" />
          </button>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="break-words text-lg font-bold leading-tight text-gray-950">
            {dataProv.item.name}
          </h2>
          {productDescription && (
            <p className="mt-1 break-words text-sm leading-snug text-gray-600">
              {productDescription}
            </p>
          )}

          {(dataProv.item.categories?.length > 0 ||
            dataProv.item.price ||
            (dataProv.item.supermarket &&
              dataProv.item.supermarket !== "CUALQUIERA")) && (
            <div className="flex min-w-0 flex-wrap gap-2">
              {dataProv.item.price && (
                <PillGenerical
                  category={`${dataProv.item.price?.replace(".", ",")}€`}
                />
              )}
              {dataProv.item.supermarket &&
                dataProv.item.supermarket !== "CUALQUIERA" && (
                  <PillGenerical
                    category={
                      SUPERMARKET_LABELS[dataProv.item.supermarket] ||
                      dataProv.item.supermarket
                    }
                  />
                )}
              {dataProv.item.categories?.map((category, index) => {
                return <PillGenerical key={index} category={category} />;
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-gray-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 p-2 sm:w-fit">
          <span className="text-sm font-semibold text-gray-700">Cantidad</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || quantity <= 1}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-sm hover:bg-gray-100 disabled:pointer-events-none disabled:opacity-40"
              aria-label="Restar unidad"
              title="Restar unidad"
              onClick={() => {
                if (quantity > 1) onQuantityChange?.(dataProv, quantity - 1);
              }}
            >
              <MdOutlineRemove className="text-xl" />
            </button>
            <p className="min-w-10 text-center text-lg font-bold leading-none text-gray-950">
              {quantity}
            </p>
            <button
              type="button"
              disabled={loading}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-[color:var(--color-primary)] text-white shadow-sm hover:bg-blue-600 disabled:pointer-events-none disabled:opacity-50"
              aria-label="Sumar unidad"
              title="Sumar unidad"
              onClick={() => onQuantityChange?.(dataProv, quantity + 1)}
            >
              <MdAdd className="text-xl" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <ButtonSecondary
            type="button"
            className="w-full px-3 sm:w-auto"
            disabled={loading}
            onClick={() => onEdit?.(dataProv.item)}
          >
            <span className="flex items-center justify-center gap-1">
              <MdOutlineEdit /> Editar
            </span>
          </ButtonSecondary>
          <ButtonGeneral
            className="w-full bg-red-600 px-3 hover:bg-red-600 sm:w-auto"
            loading={loading}
            onClick={() => onDelete?.(dataProv)}
          >
            <span className="flex items-center justify-center gap-1">
              <MdDeleteOutline className="text-lg" /> Borrar
            </span>
          </ButtonGeneral>
        </div>
      </div>
    </article>
  );
}
}
