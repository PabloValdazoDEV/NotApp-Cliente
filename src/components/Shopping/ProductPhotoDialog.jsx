import { useEffect, useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { FaCamera, FaRegImages } from "react-icons/fa6";
import { FiSearch } from "react-icons/fi";
import { MdSearchOff } from "react-icons/md";
import toast from "react-hot-toast";
import ModalFrame from "../Modal/ModalFrame";
import BasketIcon from "./BasketIcon";
import { updateItem } from "../../api/item";
import { getProductImageUrl } from "../../utils/shoppingCompletion";
import { productPlaceholder } from "../../utils/productPlaceholder";

// Foto del producto en grande. Durante la compra (shopping) muestra solo lo
// importante: qué es, cuántos y dos botones. Cambiar la foto es un segundo paso.
// shopping: { bought, missing, onTake, onMissing, quantity, subtitle }
export default function ProductPhotoDialog({ product, onClose, onItemUpdated, onEditPhoto, shopping }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [changingPhoto, setChangingPhoto] = useState(!shopping);
  const fileId = useId();
  const imageUrl = getProductImageUrl(product);
  const placeholder = productPlaceholder(product);
  useEffect(() => {
    if (!selectedFile) { setPreviewUrl(""); return; }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);
  const mutation = useMutation({
    mutationFn: updateItem,
    onSuccess(response) {
      if (response?.success === false) { toast.error(response.message); return; }
      onItemUpdated?.(response.item);
      toast.success("Foto del producto actualizada");
      onClose();
    },
    onError() { toast.error("Error al subir la foto"); },
  });
  const upload = () => {
    if (!selectedFile) return;
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!navigator.onLine || connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType)) {
      toast.error("La conexión parece mala. Prueba a subir la foto cuando mejore.");
      return;
    }
    mutation.mutate({
      item_id: product.id, name: product.name, price: product.price || "",
      description: product.description || "", categories: product.categories || [],
      supermarket: product.supermarket || "CUALQUIERA", is_recurring: product.is_recurring || false,
      file: selectedFile, imageDelete: false,
    });
  };
  const act = (action) => { onClose(); action(); };
  const shownImage = previewUrl || imageUrl;

  let footer;
  if (changingPhoto) {
    footer = (
      <div className="flex w-full gap-2">
        <button type="button" className="rd-btn gray" disabled={mutation.isPending} onClick={() => (shopping ? (setChangingPhoto(false), setSelectedFile(null)) : onClose())}>{shopping ? "Volver" : "Cerrar"}</button>
        <button type="button" className="rd-btn fill wide" disabled={!selectedFile || mutation.isPending} onClick={upload}>{mutation.isPending ? "Guardando…" : "Guardar foto"}</button>
      </div>
    );
  } else if (shopping.bought) {
    footer = (
      <div className="flex w-full gap-2">
        <button type="button" className="rd-btn gray wide" onClick={() => act(shopping.onTake)}>Sacar de la cesta</button>
        <button type="button" className="rd-btn fill wide" onClick={onClose}>Cerrar</button>
      </div>
    );
  } else {
    footer = (
      <div className="flex w-full gap-2">
        <button type="button" className="rd-btn rd-btn-amber wide" disabled={shopping.missing} onClick={() => act(shopping.onMissing)}><MdSearchOff aria-hidden="true" />No lo encuentro</button>
        <button type="button" className="rd-btn fill wide" onClick={() => act(shopping.onTake)}><BasketIcon style={{ width: 20, height: 20 }} />Lo he cogido</button>
      </div>
    );
  }

  return (
    <ModalFrame title={product.name} onClose={onClose} footer={footer} busy={mutation.isPending} className="rd-photo-dialog" width="520px">
      <div className="rd-photo-view" style={shownImage ? undefined : placeholder.style}>
        {shownImage ? <img src={shownImage} alt={`Foto de ${product.name}`} /> : <span>{placeholder.letter}</span>}
      </div>
      {shopping && !changingPhoto && (
        <div className="rd-photo-info">
          <span className="rd-photo-qty">{shopping.quantity}</span>
          {shopping.subtitle && <p>{shopping.subtitle}</p>}
          {shopping.missing && <p className="rd-photo-state">Lo marcaste como no encontrado</p>}
          {shopping.bought && <p className="rd-photo-state is-bought">Ya está en la cesta</p>}
          <button type="button" className="rd-text-btn" style={{ fontSize: 14, fontWeight: 500 }} onClick={() => setChangingPhoto(true)}><FaCamera aria-hidden="true" />{imageUrl ? "Cambiar la foto" : "Añadir una foto"}</button>
        </div>
      )}
      {changingPhoto && (
        <>
          <div className="rd-photo-options">
            <label className="rd-btn tint"><FaCamera aria-hidden="true" />Hacer foto<input id={`${fileId}-camera`} aria-label="Hacer foto" type="file" disabled={mutation.isPending} accept="image/*" capture="environment" onChange={(event) => setSelectedFile(event.target.files?.[0] || null)} /></label>
            <label className="rd-btn tint"><FaRegImages aria-hidden="true" />Galería<input id={`${fileId}-gallery`} aria-label="Elegir foto de la galería" type="file" disabled={mutation.isPending} accept="image/*" onChange={(event) => setSelectedFile(event.target.files?.[0] || null)} /></label>
            {onEditPhoto && <button type="button" className="rd-btn tint" disabled={mutation.isPending || !navigator.onLine} onClick={() => { onClose(); onEditPhoto(product); }}><FiSearch aria-hidden="true" />Buscar en internet</button>}
          </div>
          {selectedFile && <p className="rd-sub" style={{ textAlign: "center" }}>{selectedFile.name}</p>}
          {!navigator.onLine && <p className="rd-sub" style={{ textAlign: "center" }}>Para cambiar la foto necesitas conexión.</p>}
        </>
      )}
    </ModalFrame>
  );
}
