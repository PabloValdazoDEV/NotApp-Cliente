import { useState } from "react";
import { FaCamera } from "react-icons/fa6";
import { MdAdd, MdDeleteOutline, MdOutlineEdit, MdOutlineRemove, MdOutlineReplay, MdSearchOff } from "react-icons/md";
import { CATEGORY_LABELS } from "../../constants/categories";
import { productPlaceholder } from "../../utils/productPlaceholder";
import { SUPERMARKET_LABELS } from "../../constants/supermarkets";
import { getItemStatus, ITEM_STATUSES } from "../../utils/offlineShopping";
import { getProductImageUrl, getPurchasedQuantity, getRemainingQuantity, getShoppingQuantity } from "../../utils/shoppingCompletion";
import BasketIcon from "../Shopping/BasketIcon";
import PurchaseQuantityDialog from "../Shopping/PurchaseQuantityDialog";
import ProductPhotoDialog from "../Shopping/ProductPhotoDialog";
import SwipeRow from "../Shopping/SwipeRow";
import "../Shopping/ShoppingLook.css";

export default function CardItemList({
  dataProv, type, view = "list", editing = false, onDelete, onEdit, onImageClick, onQuantityChange,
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
  const placeholder = productPlaceholder(product);
  const tags = [
    ...((product.categories || []).map((value) => CATEGORY_LABELS[value] || value)),
    ...(product.supermarket && product.supermarket !== "CUALQUIERA" ? [SUPERMARKET_LABELS[product.supermarket] || product.supermarket] : []),
    ...(product.price !== undefined && product.price !== null && product.price !== "" ? [`${String(product.price).replace(".", ",")} €`] : []),
  ];
  const subline = [product.description?.trim(), ...new Set(tags)].filter(Boolean).join(" · ");
  const detail = dataProv?.detail?.trim();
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
  const backToPending = () => {
    if (onStatusChange) onStatusChange(dataProv, ITEM_STATUSES.PENDING);
    else savePurchased(0, ITEM_STATUSES.PENDING);
  };

  const picture = (className = "rd-pic") => (
    <button
      type="button"
      className={className}
      style={imageUrl ? undefined : placeholder.style}
      onClick={() => (type === "add" ? onImageClick?.(product) : setShowImageModal(true))}
      aria-label={type === "add" ? `${imageUrl ? "Cambiar la foto de" : "Añadir foto a"} ${product.name}` : `Ver ${product.name}`}
    >
      {imageUrl ? <img src={imageUrl} alt="" loading="lazy" /> : type === "add" ? <FaCamera aria-hidden="true" style={{ fontSize: 17, opacity: .7 }} /> : placeholder.letter}
    </button>
  );
  const text = (extra) => (
    <span className="rd-row-text">
      <b>{product.name}</b>
      {(detail || subline || extra) && <small>{extra}{detail && <span className="rd-detail">{detail}</span>}{detail && subline ? " · " : ""}{subline}</small>}
      {pending && <small className="rd-sync" role="status">Pendiente de sincronizar</small>}
    </span>
  );
  const dialogs = type === "do" && <>
    {purchaseStep && <PurchaseQuantityDialog itemList={dataProv} initialStep={purchaseStep} onClose={() => setPurchaseStep(null)} onSave={savePurchased} />}
    {showImageModal && <ProductPhotoDialog product={product} onClose={() => setShowImageModal(false)} onItemUpdated={onItemUpdated} onEditPhoto={onImageClick} shopping={{ bought, missing, onTake: basket, onMissing: markMissing, quantity: partial ? `${purchased} de ${quantity} en la cesta` : `×${quantity}`, subtitle: [detail, subline].filter(Boolean).join(" · ") }} />}
  </>;
  const amountLabel = partial ? `${purchased}/${quantity}` : `×${quantity}`;
  const amountButton = <button type="button" className="rd-qty" title="Cambiar cantidad comprada" aria-label={`Cantidad comprada de ${product.name}: ${purchased} de ${quantity}`} onClick={() => setPurchaseStep("quantity")}>{amountLabel}</button>;
  const basketButton = <button type="button" data-tour="shopping-register-status" className={`rd-basket ${bought ? "bought" : ""}`} aria-pressed={bought} aria-label={`${bought ? "Sacar de la cesta:" : "Meter en la cesta:"} ${product.name}`} title={bought ? "En la cesta. Toca para sacarlo." : "Meter en la cesta"} onClick={basket}><BasketIcon checked={bought} /></button>;

  if (type === "add" && editing) return (
    <div className="rd-item-row is-editing" data-item-list-id={dataProv.id}>
      <button type="button" className="rd-delete-dot" disabled={loading} onClick={() => onDelete?.(dataProv)} aria-label={`Quitar ${product.name} de la lista`}><MdOutlineRemove aria-hidden="true" /></button>
      {picture()}
      {text()}
      <button type="button" className="rd-btn tint" style={{ minHeight: 36, padding: "0 12px", fontSize: 14 }} disabled={loading} onClick={() => onEdit?.(product)}><MdOutlineEdit aria-hidden="true" />Editar</button>
    </div>
  );

  if (type === "add") return (
    <SwipeRow actions={[
      { label: "Editar", icon: <MdOutlineEdit aria-hidden="true" />, onClick: () => onEdit?.(product), disabled: loading },
      { label: "Borrar", icon: <MdDeleteOutline aria-hidden="true" />, className: "is-red", onClick: () => onDelete?.(dataProv), disabled: loading },
    ]}>
      <div className="rd-item-row" data-item-list-id={dataProv.id}>
        {picture()}
        <button type="button" className="rd-row" onClick={() => onEdit?.(product)} aria-label={`Editar ${product.name}`}>{text()}</button>
        <div className="rd-stepper" aria-label={`Cantidad de ${product.name}`}>
          <button type="button" disabled={loading || quantity <= 1} aria-label={`Restar una unidad de ${product.name}`} onClick={() => onQuantityChange?.(dataProv, quantity - 1)}><MdOutlineRemove /></button>
          <span aria-live="polite">{quantity}</span>
          <button type="button" disabled={loading || quantity >= 2147483647} aria-label={`Sumar una unidad de ${product.name}`} onClick={() => onQuantityChange?.(dataProv, quantity + 1)}><MdAdd /></button>
        </div>
      </div>
    </SwipeRow>
  );

  if (type !== "do") return null;

  if (view === "grid") return (
    <>
      <article className={`rd-tile ${bought ? "is-bought" : ""} ${missing ? "is-missing" : ""}`} data-item-list-id={dataProv.id}>
        {picture("rd-tile-img")}
        {amountButton}
        {basketButton}
        <div className="rd-tile-meta"><b>{product.name}</b><small>{missing ? "No lo encontraste" : bought ? "En la cesta" : detail || subline || " "}</small></div>
      </article>
      {dialogs}
    </>
  );

  const swipeActions = [
    { label: "Editar", icon: <MdOutlineEdit aria-hidden="true" />, onClick: () => onEdit?.(product), disabled: !navigator.onLine },
    ...(!bought && !missing ? [{ label: "No lo encuentro", icon: <MdSearchOff aria-hidden="true" />, className: "is-amber", onClick: markMissing }] : []),
    ...(missing ? [{ label: "Pendiente", icon: <MdOutlineReplay aria-hidden="true" />, className: "is-blue", onClick: backToPending }] : []),
  ];
  return (
    <>
      <SwipeRow actions={swipeActions}>
        <div className={`rd-item-row rd-shop-row ${bought ? "is-bought" : ""} ${missing ? "is-missing" : ""}`} data-item-list-id={dataProv.id}>
          {picture()}
          <button type="button" className="rd-row" onClick={() => setShowImageModal(true)} aria-label={`${product.name}: ver foto y opciones`}>{text(missing ? "No lo encontraste · " : null)}</button>
          {amountButton}
          {basketButton}
        </div>
      </SwipeRow>
      {dialogs}
    </>
  );
}
