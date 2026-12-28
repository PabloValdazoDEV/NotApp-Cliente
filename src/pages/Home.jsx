import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { Link } from "react-router";
import { FaRegStar, FaStar } from "react-icons/fa";
import { MdDragIndicator, MdOutlineHome } from "react-icons/md";
import { FiChevronRight, FiPlus } from "react-icons/fi";
import CardInvitation from "../components/Cards/CardInvitation";
import toast from "react-hot-toast";
import { addHomeFavorite, getAllHomesUser, removeHomeFavorite } from "../api/home";
import { user } from "../store/userAtom";
import ModalCreateHogar from "../components/Modal/ModalCreateHogar";
import { PageSkeleton } from "../components/Skeleton/Skeleton";
import { readOfflineCache, writeOfflineCache } from "../utils/offlineStorage";
import { moveHomeInGroup, readHomeOrder, saveHomeOrder, sortHomes } from "../utils/homeOrder";
import useOnlineStatus from "../hooks/useOnlineStatus";
import "./Home.css";

export default function Home() {
  const userValue = useAtomValue(user);
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();
  const [showCreateHome, setShowCreateHome] = useState(false);
  const [homeOrder, setHomeOrder] = useState(() => readHomeOrder(userValue?.id));
  const [draggingId, setDraggingId] = useState(null);
  const [dropTargetId, setDropTargetId] = useState(null);
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const [editing, setEditing] = useState(false);
  const drag = useRef(null);
  const dragTimer = useRef(null);
  const queryKey = ["homes", userValue?.id];

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    enabled: Boolean(userValue?.id),
    initialData: () => readOfflineCache(userValue?.id, "homes") || undefined,
    queryFn: async () => {
      const response = await getAllHomesUser(userValue.id);
      if (Array.isArray(response)) {
        writeOfflineCache(userValue.id, "homes", response);
        return response;
      }
      return readOfflineCache(userValue.id, "homes") || response;
    },
  });

  useEffect(() => {
    setHomeOrder(readHomeOrder(userValue?.id));
  }, [userValue?.id]);

  useEffect(() => () => window.clearTimeout(dragTimer.current), []);

  const favoriteMutation = useMutation({
    mutationFn: ({ homeId, isFavorite }) => isFavorite ? removeHomeFavorite(homeId) : addHomeFavorite(homeId),
    onMutate: async ({ homeId, isFavorite }) => {
      const key = ["homes", userValue.id];
      await queryClient.cancelQueries({ queryKey: key });
      const previousHomes = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (homes) => Array.isArray(homes) ? homes.map((home) => home.id === homeId ? { ...home, is_favorite: !isFavorite } : home) : homes);
      return { previousHomes };
    },
    onSuccess: (response, _variables, context) => {
      if (response?.success === false) {
        queryClient.setQueryData(["homes", userValue.id], context?.previousHomes);
        toast.error(response.message || "No se ha podido actualizar el favorito");
      }
    },
    onError: (_error, _variables, context) => {
      if (context?.previousHomes) queryClient.setQueryData(["homes", userValue.id], context.previousHomes);
      toast.error("No se ha podido actualizar el favorito");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["homes", userValue.id] }),
  });

  const sortedHomes = useMemo(() => sortHomes(data, homeOrder), [data, homeOrder]);
  const saveOrder = (homes, homeName) => {
    const ids = homes.map((home) => home.id);
    setHomeOrder(ids);
    const saved = saveHomeOrder(userValue.id, ids);
    setSortAnnouncement(`${homeName}: orden ${saved ? "guardado" : "actualizado"}.`);
    if (!saved) toast.error("El orden ha cambiado, pero el dispositivo no permite guardarlo");
  };
  const clearDrag = () => {
    window.clearTimeout(dragTimer.current);
    if (drag.current?.card) {
      drag.current.card.style.transform = "";
      drag.current.card.style.zIndex = "";
      drag.current.card.style.position = "";
    }
    drag.current = null;
    setDraggingId(null);
    setDropTargetId(null);
  };
  const moveWithKeyboard = (event, home) => {
    if (event.key === "Escape") { clearDrag(); return; }
    if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const group = sortedHomes.filter((row) => Boolean(row.is_favorite) === Boolean(home.is_favorite));
    const index = group.findIndex((row) => row.id === home.id);
    const target = group[index + (event.key === "ArrowUp" ? -1 : 1)];
    if (!target) return;
    const nextHomes = moveHomeInGroup(sortedHomes, home.id, target.id, event.key === "ArrowDown");
    if (nextHomes) saveOrder(nextHomes, home.name);
  };
  const startPointerDrag = (event, home) => {
    event.stopPropagation();
    if (event.button !== 0) return;
    clearDrag();
    event.currentTarget.setPointerCapture(event.pointerId);
    const card = event.currentTarget.closest("[data-order-home]");
    const startY = event.clientY;
    const startScroll = window.scrollY;
    dragTimer.current = window.setTimeout(() => {
      // La tarjeta sigue al dedo mientras se arrastra.
      drag.current = { homeId: home.id, targetId: null, after: false, card, startY, startScroll, lastY: startY, warned: false };
      if (card) { card.style.position = "relative"; card.style.zIndex = "30"; }
      navigator.vibrate?.(15);
      setDraggingId(home.id);
      setSortAnnouncement(`Ordenando ${home.name}. Arrastra hasta otro hogar y suelta.`);
    }, event.pointerType === "touch" ? 220 : 60);
  };
  const movePointerDrag = (event) => {
    if (!drag.current) return;
    event.preventDefault();
    const current = drag.current;
    current.lastY = event.clientY;
    if (current.card) current.card.style.transform = `translateY(${event.clientY - current.startY + window.scrollY - current.startScroll}px) scale(1.02)`;
    // La tarjeta arrastrada está debajo del dedo: se busca la primera que no sea ella.
    const target = document.elementsFromPoint(event.clientX, event.clientY)
      .map((element) => element.closest("[data-order-home]"))
      .find((element) => element && element.dataset.orderHome !== current.homeId);
    const sourceHome = sortedHomes.find((home) => home.id === current.homeId);
    const targetHome = sortedHomes.find((home) => home.id === target?.dataset.orderHome);
    const sameGroup = targetHome && sourceHome && Boolean(sourceHome.is_favorite) === Boolean(targetHome.is_favorite);
    if (targetHome && !sameGroup && !current.warned) {
      current.warned = true;
      toast("Los hogares con estrella van siempre arriba. Quita o pon la estrella para moverlo a ese grupo.", { id: "home-order-group" });
    }
    const allowed = targetHome && sourceHome && sourceHome.id !== targetHome.id && sameGroup;
    drag.current.targetId = allowed ? targetHome.id : null;
    drag.current.after = allowed && sortedHomes.indexOf(sourceHome) < sortedHomes.indexOf(targetHome);
    setDropTargetId(allowed ? targetHome.id : null);
    if (event.clientY > window.innerHeight - 100) window.scrollBy(0, 12);
    if (event.clientY < 110) window.scrollBy(0, -12);
  };
  const finishPointerDrag = (event) => {
    event.stopPropagation();
    if (drag.current?.targetId) {
      const home = sortedHomes.find((row) => row.id === drag.current.homeId);
      const nextHomes = moveHomeInGroup(sortedHomes, drag.current.homeId, drag.current.targetId, drag.current.after);
      if (nextHomes) saveOrder(nextHomes, home?.name || "Hogar");
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    clearDrag();
  };
  const openCreateHome = () => {
    if (!isOnline) { toast.error("Crear hogares necesita conexión a internet"); return; }
    setShowCreateHome(true);
  };

  if (isLoading) return <PageSkeleton />;

  const invitations = [...(userValue?.invitations || [])].sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt));
  const favorites = sortedHomes.filter((home) => home.is_favorite);
  const others = sortedHomes.filter((home) => !home.is_favorite);
  const renderHome = (home, index) => {
    const isFavorite = Boolean(home.is_favorite);
    const role = home.members?.find((member) => member.user_id === userValue.id)?.role || "MEMBER";
    const premium = home.effective_plan && home.effective_plan !== "FREE";
    const members = home.members?.length || 0;
    return (
      <div key={home.id} data-order-home={home.id} data-tour={index === 0 ? "home-card" : undefined} className={`rd-home-row ${draggingId === home.id ? "is-dragging" : ""} ${dropTargetId === home.id ? "is-drop-target" : ""}`}>
        <Link to={`/hogar/${home.id}`} className="rd-row" aria-label={`Entrar en ${home.name}`}>
          <span className="rd-home-pic">{home.image ? <img src={`https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_200/${home.image}`} alt="" loading="lazy" /> : <MdOutlineHome aria-hidden="true" />}</span>
          <span className="rd-row-text"><b>{home.name}</b><small>{members} {members === 1 ? "miembro" : "miembros"} · {role === "OWNER" ? "Propietario" : role === "ADMIN" ? "Admin" : "Miembro"}{premium ? <> · <span className="rd-plan">Premium</span></> : null}</small></span>
        </Link>
        <button className="rd-star" type="button" aria-label={`${isFavorite ? "Quitar de" : "Añadir a"} favoritos: ${home.name}`} aria-pressed={isFavorite} disabled={favoriteMutation.isPending || !isOnline} onClick={() => favoriteMutation.mutate({ homeId: home.id, isFavorite })}>{isFavorite ? <FaStar /> : <FaRegStar />}</button>
        {editing ? (
          <button type="button" className="rd-grip" aria-label={`Ordenar ${home.name}. Usa las flechas arriba y abajo.`} title="Mantén pulsado y arrastra" onKeyDown={(event) => moveWithKeyboard(event, home)} onPointerDown={(event) => startPointerDrag(event, home)} onPointerMove={movePointerDrag} onPointerUp={finishPointerDrag} onPointerCancel={clearDrag}><MdDragIndicator aria-hidden="true" /></button>
        ) : <FiChevronRight className="rd-chev" aria-hidden="true" style={{ marginRight: 12 }} />}
      </div>
    );
  };

  return (
    <section className="rd-page" aria-labelledby="homes-title">
      <div className="rd-topbar">
        <button type="button" className="rd-text-btn" onClick={() => setEditing((value) => !value)} disabled={sortedHomes.length < 2}>{editing ? "Listo" : "Editar"}</button>
        <button type="button" className="rd-icon-btn" data-tour="home-create" onClick={openCreateHome} disabled={!isOnline} aria-label="Crear hogar" title={isOnline ? "Crear hogar" : "Crear hogares necesita conexión a internet"}><FiPlus aria-hidden="true" /></button>
      </div>
      <h1 className="rd-large" id="homes-title">Hogares</h1>
      {invitations.length > 0 && <div className="rd-invites" aria-label="Invitaciones pendientes">{invitations.map((invitation) => <CardInvitation key={invitation.id} data={invitation} />)}</div>}
      {(error || data?.success === false) && <div className="rd-empty"><p>No se han podido cargar los hogares. {data?.message || "Inténtalo de nuevo."}</p><button type="button" className="rd-btn tint" onClick={() => refetch()}>Reintentar</button></div>}
      {!sortedHomes.length && !error && data?.success !== false && <div className="rd-empty"><p>Crea tu primer hogar para empezar a organizar la compra.</p><button type="button" className="rd-btn fill" onClick={openCreateHome} disabled={!isOnline}><FiPlus aria-hidden="true" /> Crear hogar</button></div>}
      {favorites.length > 0 && <><h2 className="rd-group-title">Favoritos</h2><div className="rd-group" style={{ "--rd-indent": "80px" }}>{favorites.map(renderHome)}</div></>}
      {others.length > 0 && <><h2 className="rd-group-title">{favorites.length ? "Otros hogares" : "Tus hogares"}</h2><div className="rd-group" style={{ "--rd-indent": "80px" }}>{others.map((home, index) => renderHome(home, favorites.length + index))}</div></>}
      {editing && <p className="rd-hint">Mantén pulsados los puntos y arrastra para ordenar. Los favoritos siempre van arriba.</p>}
      <p className="ux-homes-status" role="status" aria-live="polite">{sortAnnouncement}</p>
      {showCreateHome && <ModalCreateHogar isOnline={isOnline} clickClose={() => setShowCreateHome(false)} />}
    </section>
  );
}
