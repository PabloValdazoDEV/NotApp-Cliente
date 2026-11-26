import { useState } from "react";
import { FaCamera, FaExpand } from "react-icons/fa6";
import { MdAdd, MdDeleteOutline, MdOutlineEdit, MdOutlineRemove } from "react-icons/md";
import { CATEGORY_LABELS } from "../../constants/categories";
import { SUPERMARKET_LABELS } from "../../constants/supermarkets";
import { getItemStatus, ITEM_STATUSES } from "../../utils/offlineShopping";
import { getProductImageUrl, getPurchasedQuantity, getRemainingQuantity, getShoppingQuantity } from "../../utils/shoppingCompletion";
import BasketIcon from "../Shopping/BasketIcon";
import PurchaseQuantityDialog from "../Shopping/PurchaseQuantityDialog";
import ProductPhotoDialog from "../Shopping/ProductPhotoDialog";
import "../Shopping/ShoppingLook.css";

export default function CardItemList({
  dataProv, type, onDelete, onEdit, onImageClick, onQuantityChange,
  onStatusChange, onPurchasedQuantityChange, onItemUpdated,
  loading = false, pending = false,
}) {
  const [purchaseStep, setPurchaseStep] = useState(null);
  const [showImageModal, setShowImageModal] = useState(false);
  const quantity = getShoppingQuantity(dataProv);
  const purchased = getPurchasedQuantity(dataProv);
  const remaining = getRemainingQuantity(dataProv);
  const status = getItemStatus(dataProv);
  const bought = status === ITEM_STATUSES.FOUND;
  const missing = status === ITEM_STATUSES.NOT_FOUND;
  const partial = purchased > 0 && remaining > 0;
  const product = dataProv.item;
  const imageUrl = getProductImageUrl(product);
  const tags = [
    ...((product.categories || []).map((value) => CATEGORY_LABELS[value] || value)),
    ...(product.supermarket && product.supermarket !== "CUALQUIERA" ? [SUPERMARKET_LABELS[product.supermarket] || product.supermarket] : []),
    ...(product.price !== undefined && product.price !== null && product.price !== "" ? [`${String(product.price).replace(".", ",")} €`] : []),
    ...(product.is_recurring === true || product.is_recurring === "true" || product.is_recurring === 1 ? ["Recurrente"] : []),
  ];
  const savePurchased = (amount, nextStatus) => onPurchasedQuantityChange?.(dataProv, amount, nextStatus);
  const basket = () => {
    if (bought) {
      if (onStatusChange) onStatusChange(dataProv, ITEM_STATUSES.PENDING);
      else savePurchased(0, ITEM_STATUSES.PENDING);
    } else if (quantity === 1) savePurchased(1, ITEM_STATUSES.FOUND);
    else setPurchaseStep("confirm");
  };
  const markMissing = () => {
    if (quantity === 1) savePurchased(0, ITEM_STATUSES.NOT_FOUND);
    else setPurchaseStep("quantity");
  };
  const photo = (
    <button type="button" className="notapp-product-photo" onClick={() => type === "add" ? onImageClick?.(product) : setShowImageModal(true)} title={imageUrl ? "Ver foto" : "Añadir foto"} aria-label={`${imageUrl ? "Ver foto de" : "Añadir foto a"} ${product.name}`}>
      {imageUrl ? <img src={imageUrl} alt={`Foto de ${product.name}`} loading="lazy" /> : <FaCamera aria-hidden="true" />}
      {imageUrl && <span className="notapp-photo-zoom"><FaExpand aria-hidden="true" /></span>}
    </button>
  );
  const details = (
    <div className="notapp-shopping-product">
      <h2>{product.name}</h2>
      {product.description?.trim() && <p className="notapp-shopping-description">{product.description}</p>}
      {dataProv?.detail?.trim() && <p className="notapp-shopping-detail">{dataProv.detail}</p>}
      {tags.length > 0 && <div className="notapp-shopping-tags" aria-label="Etiquetas del producto">{[...new Set(tags)].map((tag) => <span key={tag}>{tag}</span>)}</div>}
      {type === "do" && <p className={`notapp-shopping-status ${bought ? "bought" : missing ? "missing" : ""}`}>
        {bought ? `${quantity} ${quantity === 1 ? "comprada" : "compradas"}` : partial ? `${purchased} ${purchased === 1 ? "comprada" : "compradas"} · ${remaining} ${missing ? remaining === 1 ? "no comprada" : "no compradas" : remaining === 1 ? "pendiente" : "pendientes"}` : missing ? `${quantity} ${quantity === 1 ? "no comprada" : "no compradas"}` : `${quantity} ${quantity === 1 ? "pendiente" : "pendientes"}`}
      </p>}
      {pending && <p className="notapp-shopping-sync" role="status">Pendiente de sincronizar</p>}
    </div>
  );

  if (type === "add") return (
    <article className="notapp-preparation-row" data-item-list-id={dataProv.id}>
      {photo}{details}
      <div className="notapp-preparation-actions">
        <div className="notapp-preparation-quantity" aria-label={`Cantidad de ${product.name}`}>
          <button type="button" disabled={loading || quantity <= 1} aria-label={`Restar una unidad de ${product.name}`} title="Restar unidad" onClick={() => onQuantityChange?.(dataProv, quantity - 1)}><MdOutlineRemove /></button>
          <span aria-live="polite">{quantity}</span>
          <button type="button" disabled={loading || quantity >= 2147483647} aria-label={`Sumar una unidad de ${product.name}`} title="Sumar unidad" onClick={() => onQuantityChange?.(dataProv, quantity + 1)}><MdAdd /></button>
        </div>
        <div className="notapp-preparation-row-buttons">
          <button type="button" disabled={loading} onClick={() => onEdit?.(product)} aria-label={`Editar ${product.name}`}><MdOutlineEdit /><span>Editar</span></button>
          <button type="button" className="delete" disabled={loading} onClick={() => onDelete?.(dataProv)} aria-label={`Borrar ${product.name} de la lista`}><MdDeleteOutline /><span>Borrar</span></button>
        </div>
      </div>
    </article>
  );

  if (type !== "do") return null;
  return (
    <>
      <article className={`notapp-shopping-row ${partial ? "is-partial" : ""}`} data-item-list-id={dataProv.id}>
        {photo}{details}
        <div className="notapp-shopping-row-actions">
          <button type="button" className="notapp-shopping-amount" title="Cambiar cantidad comprada" aria-label={`Cantidad comprada de ${product.name}: ${purchased} de ${quantity}`} onClick={() => setPurchaseStep("quantity")}>{partial ? `${purchased}/${quantity}` : `×${quantity}`}</button>
          {!bought && !missing && <button type="button" className="notapp-shopping-missing" aria-label={`Marcar como no comprado: ${product.name}`} onClick={markMissing}>No comprado</button>}
          <button type="button" className="notapp-shopping-edit" aria-label={`Editar ${product.name}`} title="Editar producto" disabled={!navigator.onLine} onClick={() => onEdit?.(product)}><MdOutlineEdit /><span>Editar</span></button>
        </div>
        <button type="button" data-tour="shopping-register-status" className={`notapp-shopping-basket ${bought ? "bought" : ""}`} aria-pressed={bought} aria-label={`${bought ? "Desmarcar" : "Marcar como comprado:"} ${product.name}`} title={bought ? "Comprado. Toca para desmarcar." : "Registrar compra"} onClick={basket}><BasketIcon checked={bought} /></button>
      </article>
      {purchaseStep && <PurchaseQuantityDialog itemList={dataProv} initialStep={purchaseStep} onClose={() => setPurchaseStep(null)} onSave={savePurchased} />}
      {showImageModal && <ProductPhotoDialog product={product} onClose={() => setShowImageModal(false)} onItemUpdated={onItemUpdated} onEditPhoto={onImageClick} shopping={{ bought, missing, onTake: basket, onMissing: markMissing }} />}
    </>
  );
}
