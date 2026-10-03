import "../Auth/MemberLook.css";
import { useAtomValue } from "jotai";
import { user } from "../../store/userAtom";
import { useState } from "react";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import ModalEditMember from "../Modal/ModalEditMember";

export default function CardMember({ data }) {
  const userContext = useAtomValue(user);
  const [modalEditMember, setModalEditMember] = useState(null);

  return (
    <>
      <li className="notapp-member-row">
        <img src={data.user.image ? `https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_200/${data.user.image}` : "/Avatar.png"} alt={`Foto de ${data.user.name}`} />
        <div className="notapp-member-copy">
          <p>{data.user.name} {data.user_id === userContext.id && <span>(Tú)</span>}</p>
          {data.user.email && <small>{data.user.email}</small>}
          <span className={`notapp-member-role ${data.role.toLowerCase()}`}>{data.role === "OWNER" ? "Propietario" : data.role === "ADMIN" ? "Administrador" : "Miembro"}</span>
        </div>
        {userContext.id !== data.user.id && data.role !== "OWNER" && <ButtonSecondary type="button" onClick={() => setModalEditMember(data)}>Editar</ButtonSecondary>}
      </li>
      {modalEditMember && <ModalEditMember clickClose={() => setModalEditMember(null)} data={data} />}
    </>
  );
}
