import ModalFrame from "../components/Modal/ModalFrame";
import "../components/Auth/MemberLook.css";
import { useNavigate, useParams } from "react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelInvitation,
  createPublicHomeInvite,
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
import { SheetGroup, SheetRow } from "../components/Sheet/SheetParts";
import { getMaxHomeMembers } from "../constants/home";
import useOnlineStatus from "../hooks/useOnlineStatus";
import { copyTextToClipboard } from "../utils/clipboard";
import { FaFacebook, FaTelegram, FaWhatsapp } from "react-icons/fa6";
import { MdLink, MdPersonAddAlt } from "react-icons/md";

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
  const [publicInviteUrl, setPublicInviteUrl] = useState("");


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
  const maxHomeMembers = getMaxHomeMembers(dataHogar);
  const occupiedPlaces = membersCount + pendingInvitations.length;
  const hasReachedMemberLimit = occupiedPlaces >= maxHomeMembers;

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

  const mutationCreatePublicInvite = useMutation({
    mutationFn: createPublicHomeInvite,
    onError: () => toast.error("No se ha podido crear el enlace de invitación"),
    onSuccess: async (data) => {
      if (data.success === false || !data.token) {
        toast.error(data.message || "No se ha podido crear el enlace");
        return;
      }

      const inviteUrl = `${window.location.origin}/unirse/${data.token}`;
      setPublicInviteUrl(inviteUrl);

      if (navigator.share) {
        try {
          await navigator.share({
            title: `Únete a ${data.home?.name || "mi hogar"}`,
            text: `Te invito a unirte a ${data.home?.name || "mi hogar"} en NotApp.`,
            url: inviteUrl,
          });
          setPublicInviteUrl("");
          return;
        } catch (error) {
          if (error?.name === "AbortError") return;
        }
      }

    },
  });

  const copyPublicInvite = async () => {
    try {
      await copyTextToClipboard(publicInviteUrl);
      toast.success("Enlace copiado");
    } catch {
      toast.error("No se ha podido copiar el enlace");
    }
  };

  const shareMessage = encodeURIComponent(
    `Te invito a unirte a ${dataHogar?.name || "mi hogar"} en NotApp: ${publicInviteUrl}`
  );
  const encodedPublicInviteUrl = encodeURIComponent(publicInviteUrl);

  const onSubmitInviteHogar = (data) => {
    if (!isOnline) {
      toast.error("Invitar miembros necesita conexión a internet");
      return;
    }

    if (hasReachedMemberLimit) {
      toast.error(`Este hogar puede tener como máximo ${maxHomeMembers} miembros`);
      return;
    }

    mutationInivteHogar.mutate({ ...data, id: hogar_id });
  };

  return (
    <>
      <section className="notapp-members-page">
        <header className="notapp-members-heading">
          <div><h2>Miembros del hogar</h2><p>Compartid las listas y organizad la compra juntos.</p></div>
          <div className="notapp-members-heading-actions">
            <ButtonSecondary type="button" disabled={hasReachedMemberLimit || !isOnline} onClick={() => setModalInvite(true)}><MdPersonAddAlt aria-hidden="true" /> Invitar</ButtonSecondary>
          </div>
        </header>
        <div className="notapp-members-layout">
          <div className="notapp-members-list">
            <div className="notapp-members-list-title"><h3>Miembros</h3><span>{membersCount}/{maxHomeMembers}</span></div>
            <ul>{(dataHogar?.members || []).map((member) => <CardMember data={member} key={member.id} />)}</ul>
          </div>
          <aside className="notapp-members-info">
            <h3>Un hogar compartido</h3><p>Los administradores pueden gestionar miembros y permisos. Los miembros participan en los productos y listas del hogar.</p>
            <div className="notapp-members-capacity"><span>Plazas ocupadas</span><strong>{occupiedPlaces}/{maxHomeMembers}</strong></div>
            <div className="notapp-members-capacity-bar"><span style={{ width: `${Math.min(100, occupiedPlaces / maxHomeMembers * 100)}%` }} /></div>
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
          <p className="notapp-members-mobile-capacity">Plazas ocupadas: {occupiedPlaces}/{maxHomeMembers}{hasReachedMemberLimit ? " · Límite alcanzado" : ""}</p>
        </section>
      </section>
      {modalInvite && <ModalFrame title={`Invitar a ${dataHogar?.name || "tu hogar"}`} onClose={() => { setModalInvite(false); setPublicInviteUrl(""); }} busy={mutationInivteHogar.isPending} width={440} sheet cancelLabel="Cerrar" className="rd-sheet-short">
        <div className="rd-sheet-form">
          <SheetGroup title="Por enlace">
            <div className="rd-sr rd-sr-text-row"><span className="rd-sr-text"><b>Cualquiera con el enlace puede unirse</b><small>Caduca en 30 días · {Math.max(0, maxHomeMembers - occupiedPlaces)} {Math.max(0, maxHomeMembers - occupiedPlaces) === 1 ? "plaza libre" : "plazas libres"}</small></span></div>
          </SheetGroup>
          {publicInviteUrl ? (
            <SheetGroup hint="Copia el enlace o envíalo por una de estas apps.">
              <SheetRow label="Enlace" htmlFor="public-home-invite"><input id="public-home-invite" readOnly value={publicInviteUrl} onFocus={(event) => event.target.select()} /></SheetRow>
              <button type="button" className="rd-sr rd-sr-link" onClick={copyPublicInvite}>Copiar enlace</button>
              <div className="rd-share-links">
                <a href={`https://wa.me/?text=${shareMessage}`} target="_blank" rel="noreferrer"><FaWhatsapp aria-hidden="true" /> WhatsApp</a>
                <a href={`https://t.me/share/url?url=${encodedPublicInviteUrl}&text=${encodeURIComponent(`Únete a ${dataHogar?.name || "mi hogar"} en NotApp`)}`} target="_blank" rel="noreferrer"><FaTelegram aria-hidden="true" /> Telegram</a>
                <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodedPublicInviteUrl}`} target="_blank" rel="noreferrer"><FaFacebook aria-hidden="true" /> Facebook</a>
              </div>
            </SheetGroup>
          ) : (
            <button type="button" className="rd-btn fill wide rd-sheet-main" disabled={hasReachedMemberLimit || !isOnline || mutationCreatePublicInvite.isPending} onClick={() => mutationCreatePublicInvite.mutate(hogar_id)}><MdLink aria-hidden="true" />{mutationCreatePublicInvite.isPending ? "Creando enlace…" : "Compartir enlace"}</button>
          )}
          <form onSubmit={handleSubmit(onSubmitInviteHogar)} noValidate>
            <SheetGroup title="Por correo">
              <SheetRow error={errors.email}>
                <label className="sr-only" htmlFor="member-invite-email">Correo electrónico</label>
                <input id="member-invite-email" type="email" autoComplete="email" inputMode="email" placeholder="nombre@correo.es" {...register("email", { required: "Escribe un correo electrónico" })} aria-invalid={Boolean(errors.email) || undefined} />
                <button type="submit" className="rd-sr-inline-btn" disabled={hasReachedMemberLimit || !isOnline || mutationInivteHogar.isPending}>{mutationInivteHogar.isPending ? "Enviando…" : "Enviar"}</button>
              </SheetRow>
            </SheetGroup>
            {errors.email && <p role="alert" className="rd-sg-error">{errors.email.message}</p>}
          </form>
          {hasReachedMemberLimit && <p className="rd-sg-error">Este hogar ya tiene todas sus plazas ocupadas.</p>}
          {!isOnline && <p className="rd-sg-error">Invitar necesita conexión a internet.</p>}
        </div>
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
