import { useId, useState } from "react";
import ModalFrame from "../Modal/ModalFrame";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import BasketIcon from "./BasketIcon";
import { getPurchasedQuantity, getShoppingQuantity } from "../../utils/shoppingCompletion";
import { ITEM_STATUSES } from "../../utils/offlineShopping";
import "./ShoppingLook.css";

export default function PurchaseQuantityDialog({ itemList, initialStep = "confirm", onClose, onSave }) {
  const quantity = getShoppingQuantity(itemList);
  const [step, setStep] = useState(initialStep);
  const [amount, setAmount] = useState(String(getPurchasedQuantity(itemList)));
  const [error, setError] = useState("");
  const inputId = useId();
  const numericAmount = Number(amount);
  const validAmount = amount !== "" && Number.isInteger(numericAmount) && numericAmount >= 0 && numericAmount <= quantity;
  const remaining = Math.max(0, quantity - (validAmount ? numericAmount : 0));
  const save = (value) => {
    if (!Number.isInteger(value) || value < 0 || value > quantity) {
      setError(`Introduce un número entero entre 0 y ${quantity}.`);
      return;
    }
    onSave(value, value === quantity ? ITEM_STATUSES.FOUND : ITEM_STATUSES.NOT_FOUND);
    onClose();
  };
  const footer = (
    <div className="notapp-shopping-dialog-footer">
      <ButtonSecondary type="button" onClick={onClose}>Cancelar</ButtonSecondary>
      <ButtonGeneral type="button" onClick={() => save(quantity)}>{`Sí, las ${quantity}`}</ButtonGeneral>
    </div>
  );

  // La confirmación se queda como estaba; elegir la cantidad es una hoja corta.
  if (step === "confirm") {
    return (
      <ModalFrame title="¿Has encontrado todo?" onClose={onClose} footer={footer} className="notapp-purchase-dialog" width="420px">
        <div className="notapp-purchase-product">
          <BasketIcon />
          <div><strong>{itemList.item.name}</strong><p>{quantity} unidades previstas</p></div>
        </div>
        <ButtonSecondary type="button" className="notapp-purchase-partial" onClick={() => setStep("quantity")}>No, indicar cantidad</ButtonSecondary>
        {error && <p className="notapp-shopping-dialog-error" role="alert">{error}</p>}
      </ModalFrame>
    );
  }

  const current = validAmount ? numericAmount : 0;
  return (
    <ModalFrame title={itemList.item.name} onClose={onClose} sheet className="rd-sheet-short rd-qty-sheet" width="420px" action={{ label: "Listo", onClick: () => save(validAmount ? numericAmount : NaN) }}>
      <p className="rd-qty-question">¿Cuántas has encontrado?</p>
      <div className="rd-qty-stepper">
        <button type="button" aria-label="Restar una unidad" disabled={current <= 0} onClick={() => { setAmount(String(Math.max(0, current - 1))); setError(""); }}>−</button>
        <div className="rd-qty-value">
          <label className="sr-only" htmlFor={inputId}>Unidades encontradas de {quantity}</label>
          <input id={inputId} type="number" min="0" max={quantity} step="1" inputMode="numeric" required value={amount} onChange={(event) => { setAmount(event.target.value); setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); save(validAmount ? numericAmount : NaN); } }} />
          <small>de {quantity}</small>
        </div>
        <button type="button" aria-label="Sumar una unidad" disabled={current >= quantity} onClick={() => { setAmount(String(Math.min(quantity, current + 1))); setError(""); }}>+</button>
      </div>
      <p className="rd-qty-result" role="status">{remaining ? remaining === 1 ? "Falta 1 · irá a «No encontrados»" : `Faltan ${remaining} · irán a «No encontrados»` : "Todo comprado"}</p>
      <div className="rd-qty-quick">
        <button type="button" onClick={() => save(quantity)}>Todas ({quantity})</button>
        <button type="button" onClick={() => save(0)}>Ninguna</button>
      </div>
      {error && <p className="notapp-shopping-dialog-error" role="alert">{error}</p>}
    </ModalFrame>
  );
}
