import "../Auth/AccountLook.css";
import toast from "react-hot-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getHomeInvitation } from "../../api/home";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import { updateInvitation } from "../../api/member";
import { useSetAtom } from "jotai";
import { fetchUser } from "../../store/userAtom";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import { FaUserGroup } from "react-icons/fa6";
import { SkeletonBlock } from "../Skeleton/Skeleton";

export default function CardInvitation({ data }) {
  const queryClient = useQueryClient();
  const fetchUserContext = useSetAtom(fetchUser);
  const {
    data: dataQuery,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["getHomeInvitation", data.home_id],
    queryFn: () => {
      return getHomeInvitation(data.home_id);
    },
  });
  const mutation = useMutation({
    mutationFn: updateInvitation,
    onError: () => toast.error("No se ha podido actualizar la invitación"),
    onSuccess: (response) => {
      if (response?.success === false) { toast.error(response.message); return; }
      fetchUserContext();
      queryClient.invalidateQueries();
    },
  });

  const onSubmit = (valueInvitation) => {
    if (mutation.isPending) return;
    mutation.mutate({ id_invitation: data.id, accept: valueInvitation });
  };

  const timeAgo = (dateString) => {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now - date) / 1000);

  const intervals = [
    { label: "year", seconds: 31536000 },
    { label: "month", seconds: 2592000 },
    { label: "day", seconds: 86400 },
    { label: "hour", seconds: 3600 },
    { label: "minute", seconds: 60 },
    { label: "second", seconds: 1 },
  ];

  const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

  for (const interval of intervals) {
    const value = Math.floor(seconds / interval.seconds);
    if (value >= 1) {
      return rtf.format(-value, interval.label);
    }
  }

  return "Ahora mismo";
}


  if (isLoading) {
    return <SkeletonBlock className="h-24 w-full rounded-xl" />;
  }
  if (error || !dataQuery?.id) {
    return <div className="notapp-invitation-card"><div className="notapp-invitation-copy"><h3>Invitación pendiente</h3><p>No se ha podido cargar el hogar.</p></div><ButtonSecondary onClick={() => refetch()}>Volver a intentar</ButtonSecondary></div>;
  }
  return (
    <article className="notapp-invitation-card">
      {dataQuery.image ? <img src={`https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_200/${dataQuery.image}`} alt={`Foto de ${dataQuery.name}`} className="notapp-invitation-photo" /> : <span className="notapp-invitation-photo" aria-hidden="true">{dataQuery.name?.trim()?.charAt(0)?.toUpperCase() || "H"}</span>}
      <div className="notapp-invitation-copy">
        <span>{data.home_id === dataQuery.id && timeAgo(data.createdAt)}</span>
        <h3>{dataQuery.name}</h3>
        <p><FaUserGroup aria-hidden="true" />{dataQuery.members?.length || 0} {dataQuery.members?.length === 1 ? "miembro" : "miembros"}</p>
      </div>
      <div className="notapp-invitation-actions">
        <ButtonSecondary type="button" disabled={mutation.isPending} loading={mutation.isPending && mutation.variables?.accept === false} onClick={() => onSubmit(false)}>Rechazar</ButtonSecondary>
        <ButtonGeneral type="button" disabled={mutation.isPending} loading={mutation.isPending && mutation.variables?.accept === true} onClick={() => onSubmit(true)}>Aceptar</ButtonGeneral>
      </div>
    </article>
  );
}
