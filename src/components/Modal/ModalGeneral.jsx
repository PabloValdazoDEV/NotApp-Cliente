import ButtonGeneral from "../Buttons/ButtonGeneral";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import ModalFrame from "./ModalFrame";

export default function ModalGeneral({
  titulo = "Confirmar",
  text = "¿Quieres continuar?",
  textBtnGreen = "Aceptar",
  textBtnRed = "Cancelar",
  onClickGreen,
  onClickRed,
  onClose,
  loading = false,
}) {
  const greenIsCancel = /cancelar|volver/i.test(textBtnGreen);
  const cancel = greenIsCancel ? onClickGreen : onClickRed;
  const action = greenIsCancel ? onClickRed : onClickGreen;
  const actionLabel = greenIsCancel ? textBtnRed : textBtnGreen;
  const isDestructive = /borrar|eliminar|salir|rechazar/i.test(actionLabel);
  return (
    <ModalFrame
      title={titulo}
      onClose={onClose || cancel}
      busy={loading}
      className="notapp-confirm"
      width={440}
      footer={
        <>
          <ButtonSecondary type="button" onClick={cancel} disabled={loading}>
            {greenIsCancel ? textBtnGreen : textBtnRed}
          </ButtonSecondary>
          <ButtonGeneral type="button" onClick={action} loading={loading} className={isDestructive ? "notapp-modal-danger-button" : ""}>
            {actionLabel}
          </ButtonGeneral>
        </>
      }
    >
      <p>{text}</p>
    </ModalFrame>
  );
}
