import ButtonGeneral from "../Buttons/ButtonGeneral";
import ModalFrame from "./ModalFrame";

export default function ModalMember({ btnDelete, btnRol, data, onClickX }) {
  return (
    <ModalFrame title={`Editar a ${data.user.name}`} onClose={onClickX} width={440}>
      <div className="flex flex-col gap-4">
        <p>{data.user.name} tiene el rol de {data.role === "ADMIN" ? "Administrador" : "Miembro"}.</p>
        <p>Los administradores pueden invitar y eliminar miembros, editar los datos del hogar y gestionar permisos.</p>
        <ButtonGeneral type="button" onClick={btnRol}>
          Cambiar a {data.role !== "ADMIN" ? "Administrador" : "Miembro"}
        </ButtonGeneral>
        <div className="border-t border-slate-200 pt-4 flex flex-col gap-3">
          <p>¿Quieres eliminar a {data.user.name} del hogar?</p>
          <ButtonGeneral type="button" onClick={btnDelete} className="notapp-modal-danger-button">Eliminar miembro</ButtonGeneral>
        </div>
      </div>
    </ModalFrame>
  );
}
