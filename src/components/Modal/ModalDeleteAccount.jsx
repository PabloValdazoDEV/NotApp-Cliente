import ModalFrame from "./ModalFrame";
import { useState } from "react";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import InputGeneral from "../Input/InputGeneral";

const CONFIRMATION_TEXT = "ELIMINAR";

export default function ModalDeleteAccount({
  loading,
  onClose,
  onSubmit,
  requiresPassword = true,
}) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const canDelete =
    (!requiresPassword || password.trim()) &&
    confirmation === CONFIRMATION_TEXT;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canDelete || loading) return;

    onSubmit({
      password,
      confirmation,
    });
  };

  return (
    <ModalFrame title="Eliminar cuenta" onClose={onClose} busy={loading} mode="legacy">
      <form
        onSubmit={handleSubmit}
        className="notapp-delete-panel flex w-full max-w-md flex-col gap-5 rounded-lg bg-white p-6 shadow-lg"
      >
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-bold text-red-700">Eliminar cuenta</h2>
          <p className="text-sm text-gray-600">
            Esta accion es permanente. Se borrara tu perfil, tus invitaciones y
            los hogares donde seas el unico miembro.
          </p>
          <p className="text-sm text-gray-600">
            En hogares compartidos, si eres owner, la propiedad pasara al admin
            mas antiguo. Si no hay admins, pasara al miembro mas antiguo.
          </p>
        </div>

        {requiresPassword ? (
          <div className="flex flex-col gap-2">
            <label className="text-sm font-bold text-gray-800" htmlFor="password">
              Contraseña
            </label>
            <InputGeneral
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Tu contraseña"
            />
          </div>
        ) : (
          <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
            Esta cuenta usa Google y no tiene una contraseña local. Solo
            necesitas confirmar la eliminación.
          </p>
        )}

        <div className="flex flex-col gap-2">
          <label
            className="text-sm font-bold text-gray-800"
            htmlFor="delete-confirmation"
          >
            Escribe {CONFIRMATION_TEXT}
          </label>
          <InputGeneral
            id="delete-confirmation"
            name="delete-confirmation"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder={CONFIRMATION_TEXT}
          />
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <ButtonSecondary
            type="button"
            className="w-full sm:w-auto"
            disabled={loading}
            onClick={onClose}
          >
            Cancelar
          </ButtonSecondary>
          <ButtonGeneral
            type="submit"
            className="w-full bg-red-600 hover:bg-red-700 sm:w-auto"
            disabled={!canDelete || loading}
            loading={loading}
          >
            Eliminar cuenta
          </ButtonGeneral>
        </div>
      </form>
    </ModalFrame>
  );
}
