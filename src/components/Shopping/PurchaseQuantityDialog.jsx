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
      <ButtonGeneral type="button" onClick={() => save(step === "confirm" ? quantity : validAmount ? numericAmount : NaN)}>
        {step === "confirm" ? `Sí, las ${quantity}` : "Guardar"}
      </ButtonGeneral>
    </div>
  );

  return (
    <ModalFrame title={step === "confirm" ? "¿Has encontrado todo?" : itemList.item.name} onClose={onClose} footer={footer} className="notapp-purchase-dialog" width="420px">
      {step === "confirm" ? (
        <>
          <div className="notapp-purchase-product">
            <BasketIcon />
            <div><strong>{itemList.item.name}</strong><p>{quantity} unidades previstas</p></div>
          </div>
          <ButtonSecondary type="button" className="notapp-purchase-partial" onClick={() => setStep("quantity")}>No, indicar cantidad</ButtonSecondary>
        </>
      ) : (
        <>
          <p className="notapp-shopping-dialog-note">¿Cuántas has encontrado?</p>
          <div className="notapp-quantity-counter">
            <button type="button" aria-label="Restar una unidad" disabled={validAmount && numericAmount <= 0} onClick={() => { setAmount(String(Math.max(0, (validAmount ? numericAmount : 0) - 1))); setError(""); }}>−</button>
            <div className="notapp-quantity-value">
              <label className="sr-only" htmlFor={inputId}>Unidades encontradas de {quantity}</label>
              <input id={inputId} type="number" min="0" max={quantity} step="1" inputMode="numeric" required value={amount} onChange={(event) => { setAmount(event.target.value); setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); save(validAmount ? numericAmount : NaN); } }} />
              <span>de {quantity}</span>
            </div>
            <button type="button" aria-label="Sumar una unidad" disabled={validAmount && numericAmount >= quantity} onClick={() => { setAmount(String(Math.min(quantity, (validAmount ? numericAmount : 0) + 1))); setError(""); }}>+</button>
          </div>
          <p className="notapp-quantity-result" role="status">{remaining ? `${remaining} ${remaining === 1 ? "no comprada" : "no compradas"}` : "Todo comprado"}</p>
        </>
      )}
      {error && <p className="notapp-shopping-dialog-error" role="alert">{error}</p>}
    </ModalFrame>
  );
}
