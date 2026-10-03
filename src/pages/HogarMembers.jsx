import ModalFrame from "../components/Modal/ModalFrame";
import "../components/Auth/MemberLook.css";
import { useNavigate, useParams } from "react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelInvitation,
  deleteMember,
  getPendingInvitations,
  postInvite,
} from "../api/member";
import { useAtomValue } from "jotai";
import { user } from "../store/userAtom";
import ModalGeneral from "../components/Modal/ModalGeneral";
import toast from "react-hot-toast";
import CardMember from "../components/Cards/CardMember";
import ButtonSecondary from "../components/Buttons/ButtonSecondary";
import InputGeneral from "../components/Input/InputGeneral";
import { MAX_HOME_MEMBERS } from "../constants/home";
import useOnlineStatus from "../hooks/useOnlineStatus";

const getPendingInvitationRows = (response, dataHogar) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.pendingInvitations)) return response.pendingInvitations;
  if (Array.isArray(response?.invitations)) return response.invitations;
  if (Array.isArray(dataHogar?.pendingInvitations)) return dataHogar.pendingInvitations;
  if (Array.isArray(dataHogar?.invitations)) {
    return dataHogar.invitations.filter((invitation) => {
      const status = invitation.status || invitation.state;
      return !status || status === "PENDING";
    });
  }

  return [];
};

const getInvitationName = (invitation) =>
  invitation.email ||
  invitation.user?.email ||
  invitation.invitedUser?.email ||
  invitation.name ||
  "Invitación pendiente";

const formatInvitationDate = (dateString) => {
  if (!dateString) return null;

  return new Intl.DateTimeFormat("es", {
    day: "2-digit",
    month: "short",
  }).format(new Date(dateString));
};

export default function HogarMembers({dataHogar}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hogar_id } = useParams();
  const userContext = useAtomValue(user);
  const isOnline = useOnlineStatus();


  const [modalMember, setModalMember] = useState(false);
  const [modalInvite, setModalInvite] = useState(false);


  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const { data: pendingInvitationsData, isLoading: pendingInvitationsLoading } =
    useQuery({
      queryKey: ["pendingInvitations", hogar_id],
      queryFn: () => getPendingInvitations(hogar_id),
      enabled: Boolean(hogar_id),
    });

  const pendingInvitations = getPendingInvitationRows(
    pendingInvitationsData,
    dataHogar
  );
  const membersCount = dataHogar?.members?.length || 0;
  const occupiedPlaces = membersCount + pendingInvitations.length;
  const hasReachedMemberLimit = occupiedPlaces >= MAX_HOME_MEMBERS;

  const mutationInivteHogar = useMutation({
    mutationFn: postInvite,
    onError: () => toast.error("No se ha podido completar la acción. Vuelve a intentarlo."),
    onSuccess: (data) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        toast.success(data.message);
        reset();
        setModalInvite(false);
      }
      queryClient.invalidateQueries();
    },
  });

  const mutationDeleteMember = useMutation({
    mutationFn: deleteMember,
    onError: () => toast.error("No se ha podido completar la acción. Vuelve a intentarlo."),
    onSuccess: (data) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        toast.success(data.message);
      }
      queryClient.invalidateQueries();
    },
  });

  const mutationCancelInvitation = useMutation({
    mutationFn: cancelInvitation,
    onError: () => toast.error("No se ha podido completar la acción. Vuelve a intentarlo."),
    onSuccess: (data) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        toast.success(data.message || "Invitación cancelada");
      }
      queryClient.invalidateQueries();
    },
  });

  const onSubmitInviteHogar = (data) => {
    if (!isOnline) {
      toast.error("Invitar miembros necesita conexión a internet");
      return;
    }

    if (hasReachedMemberLimit) {
      toast.error(`Un hogar puede tener como máximo ${MAX_HOME_MEMBERS} miembros`);
      return;
    }

    mutationInivteHogar.mutate({ ...data, id: hogar_id });
  };

  return (
    <>
      <section className="notapp-members-page">
        <header className="notapp-members-heading">
          <div><h2>Miembros del hogar</h2><p>Compartid las listas y organizad la compra juntos.</p></div>
          <ButtonSecondary type="button" disabled={hasReachedMemberLimit || !isOnline} onClick={() => setModalInvite(true)}>Invitar</ButtonSecondary>
        </header>
        <div className="notapp-members-layout">
          <div className="notapp-members-list">
            <div className="notapp-members-list-title"><h3>Miembros</h3><span>{membersCount}/{MAX_HOME_MEMBERS}</span></div>
            <ul>{(dataHogar?.members || []).map((member) => <CardMember data={member} key={member.id} />)}</ul>
          </div>
          <aside className="notapp-members-info">
            <h3>Un hogar compartido</h3><p>Los administradores pueden gestionar miembros y permisos. Los miembros participan en los productos y listas del hogar.</p>
            <div className="notapp-members-capacity"><span>Plazas ocupadas</span><strong>{occupiedPlaces}/{MAX_HOME_MEMBERS}</strong></div>
            <div className="notapp-members-capacity-bar"><span style={{ width: `${Math.min(100, occupiedPlaces / MAX_HOME_MEMBERS * 100)}%` }} /></div>
            <p>Las invitaciones pendientes también reservan una plaza.</p>
          </aside>
        </div>
        <section className="notapp-members-pending">
          <header><h3>Invitaciones pendientes</h3><span>{pendingInvitations.length}</span></header>
          {pendingInvitationsLoading && <p>Cargando invitaciones…</p>}
          {!pendingInvitationsLoading && pendingInvitationsData?.success === false && <p>No se han podido cargar las invitaciones pendientes.</p>}
          {!pendingInvitationsLoading && pendingInvitationsData?.success !== false && !pendingInvitations.length && <p>No hay invitaciones pendientes.</p>}
          {pendingInvitations.length > 0 && <ul>{pendingInvitations.map((invitation) => <li key={invitation.id}>
            <div><strong>{getInvitationName(invitation)}</strong>{formatInvitationDate(invitation.createdAt) && <p>Enviada el {formatInvitationDate(invitation.createdAt)}</p>}</div>
            <ButtonSecondary type="button" loading={mutationCancelInvitation.isPending && mutationCancelInvitation.variables === invitation.id} disabled={!isOnline || mutationCancelInvitation.isPending} onClick={() => mutationCancelInvitation.mutate(invitation.id)}>Cancelar invitación</ButtonSecondary>
          </li>)}</ul>}
          <p className="notapp-members-mobile-capacity">Plazas ocupadas: {occupiedPlaces}/{MAX_HOME_MEMBERS}{hasReachedMemberLimit ? " · Límite alcanzado" : ""}</p>
        </section>
      </section>
      {modalInvite && <ModalFrame title="Invitar a tu hogar" onClose={() => setModalInvite(false)} busy={mutationInivteHogar.isPending} width={440}>
        <p className="notapp-member-invite-intro">Envía una invitación por correo. Quedan {Math.max(0, MAX_HOME_MEMBERS - occupiedPlaces)} plazas.</p>
        <form className="notapp-member-invite-form" onSubmit={handleSubmit(onSubmitInviteHogar)}>
          <label htmlFor="member-invite-email">Correo electrónico</label>
          <InputGeneral id="member-invite-email" type="email" autoComplete="email" placeholder="tu@email.com" {...register("email", { required: "Escribe un correo electrónico" })} aria-invalid={Boolean(errors.email) || undefined} />
          {errors.email && <p role="alert" className="text-xs text-red-600">{errors.email.message}</p>}
          <div className="notapp-member-invite-actions"><ButtonSecondary type="button" disabled={mutationInivteHogar.isPending} onClick={() => setModalInvite(false)}>Cancelar</ButtonSecondary><ButtonSecondary type="submit" disabled={hasReachedMemberLimit || !isOnline} loading={mutationInivteHogar.isPending}>Enviar invitación</ButtonSecondary></div>
        </form>
      </ModalFrame>}
          {modalMember && (
            <ModalGeneral
              titulo={`Salir de ${dataHogar?.name}`}
              text="No podras acceder a las lista de este hogar."
              textBtnGreen="Cancelar"
              textBtnRed="Salir"
              onClickGreen={() => {
                setModalMember(false);
              }}
              onClickRed={() => {
                if (!isOnline) {
                  toast.error("Salir del hogar necesita conexión a internet");
                  return;
                }

                const myMember = dataHogar.members.filter(
                  (member) => member.user_id === userContext.id
                );
                if (myMember[0].id) {
                  navigate("/home");
                }
                mutationDeleteMember.mutate(myMember[0].id);
              }}
            />
          )}
    </>
  );
}
