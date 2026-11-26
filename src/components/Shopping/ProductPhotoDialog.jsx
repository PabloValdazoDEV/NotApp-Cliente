import { useEffect, useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { FaCamera, FaRegImages } from "react-icons/fa6";
import toast from "react-hot-toast";
import ModalFrame from "../Modal/ModalFrame";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import { updateItem } from "../../api/item";
import { getProductImageUrl } from "../../utils/shoppingCompletion";

// shopping (opcional, durante la compra): { bought, missing, onTake, onMissing }.
// Permite marcar el producto como cogido o no encontrado desde la foto; la ventana se cierra sola.
export default function ProductPhotoDialog({ product, onClose, onItemUpdated, onEditPhoto, shopping }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const fileId = useId();
  const imageUrl = getProductImageUrl(product);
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
  const footer = selectedFile || !shopping
    ? <div className="notapp-shopping-dialog-footer"><ButtonSecondary type="button" disabled={mutation.isPending} onClick={onClose}>Cerrar</ButtonSecondary><ButtonGeneral type="button" disabled={!selectedFile} loading={mutation.isPending} onClick={upload}>Guardar foto</ButtonGeneral></div>
    : shopping.bought
      ? <div className="notapp-shopping-dialog-footer"><ButtonSecondary type="button" onClick={() => act(shopping.onTake)}>Ya no lo llevo</ButtonSecondary><ButtonGeneral type="button" onClick={onClose}>Cerrar</ButtonGeneral></div>
      : <div className="notapp-shopping-dialog-footer"><ButtonSecondary type="button" disabled={shopping.missing} onClick={() => act(shopping.onMissing)}>No lo encuentro</ButtonSecondary><ButtonGeneral type="button" onClick={() => act(shopping.onTake)}>Lo he cogido</ButtonGeneral></div>;
  return (
    <ModalFrame title={product.name} onClose={onClose} footer={footer} busy={mutation.isPending} className="notapp-photo-dialog" width="560px">
      {previewUrl || imageUrl ? <img className="notapp-product-view-photo" src={previewUrl || imageUrl} alt={`Foto de ${product.name}`} /> : <div className="notapp-product-view-empty"><FaCamera /> Sin foto todavía</div>}
      <div className="notapp-product-photo-options">
        <label><FaCamera /> Hacer foto<input id={`${fileId}-camera`} aria-label="Hacer foto" type="file" disabled={mutation.isPending} accept="image/*" capture="environment" onChange={(event) => setSelectedFile(event.target.files?.[0] || null)} /></label>
        <label><FaRegImages /> Galería<input id={`${fileId}-gallery`} aria-label="Elegir foto de la galería" type="file" disabled={mutation.isPending} accept="image/*" onChange={(event) => setSelectedFile(event.target.files?.[0] || null)} /></label>
        {onEditPhoto && <button type="button" disabled={mutation.isPending || !navigator.onLine} onClick={() => { onClose(); onEditPhoto(product); }}>Editar foto</button>}
      </div>
      {selectedFile && <p className="notapp-product-photo-file">{selectedFile.name}</p>}
      {!navigator.onLine && <p className="notapp-carry-note">Puedes ver la foto guardada. Para cambiarla necesitas conexión.</p>}
    </ModalFrame>
  );
}
