import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { Link } from "react-router";
import { FaRegStar, FaStar } from "react-icons/fa";
import { MdOutlineHome } from "react-icons/md";
import { FiChevronRight, FiGrid, FiList, FiPlus } from "react-icons/fi";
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

const VIEW_KEY = "notapp:homes-view";
const readView = () => {
  try { return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list"; } catch { return "list"; }
};

export default function Home() {
  const userValue = useAtomValue(user);
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();
  const [showCreateHome, setShowCreateHome] = useState(false);
  const [homeOrder, setHomeOrder] = useState(() => readHomeOrder(userValue?.id));
  const [draggingId, setDraggingId] = useState(null);
  const [dropTargetId, setDropTargetId] = useState(null);
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const [view, setView] = useState(readView);
  const drag = useRef(null);
  const press = useRef(null);
  const justDragged = useRef(false);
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

  useEffect(() => () => window.clearTimeout(press.current?.timer), []);

  // Mientras se arrastra un hogar con el dedo, la página no hace scroll.
  useEffect(() => {
    const blockScroll = (event) => { if (drag.current) event.preventDefault(); };
    document.addEventListener("touchmove", blockScroll, { passive: false });
    return () => document.removeEventListener("touchmove", blockScroll);
  }, []);

  const changeView = (next) => {
    setView(next);
    try { localStorage.setItem(VIEW_KEY, next); } catch { /* sin almacenamiento: solo dura esta visita */ }
  };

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
    window.clearTimeout(press.current?.timer);
    press.current = null;
    if (drag.current?.card) {
      drag.current.card.style.transform = "";
      drag.current.card.style.zIndex = "";
      drag.current.card.style.position = "";
    }
    drag.current = null;
    setDraggingId(null);
    setDropTargetId(null);
  };
  // Con el teclado: Alt + flechas mueve el hogar enfocado.
  const moveWithKeyboard = (event, home) => {
    if (!event.altKey || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const back = event.key === "ArrowUp" || event.key === "ArrowLeft";
    const group = sortedHomes.filter((row) => Boolean(row.is_favorite) === Boolean(home.is_favorite));
    const index = group.findIndex((row) => row.id === home.id);
    const target = group[index + (back ? -1 : 1)];
    if (!target) return;
    const nextHomes = moveHomeInGroup(sortedHomes, home.id, target.id, !back);
    if (nextHomes) saveOrder(nextHomes, home.name);
  };
  // Mantener pulsado un hogar lo "levanta"; después se arrastra a su sitio.
  // Si el dedo se mueve antes, es un scroll normal y no se mueve nada.
  const onPressStart = (event, home) => {
    if (event.button !== 0 || sortedHomes.length < 2 || event.target.closest("button")) return;
    clearDrag();
    const card = event.currentTarget;
    const pointerId = event.pointerId;
    press.current = {
      x: event.clientX,
      y: event.clientY,
      timer: window.setTimeout(() => {
        if (!press.current) return;
        drag.current = { homeId: home.id, targetId: null, after: false, card, startX: press.current.x, startY: press.current.y, startScroll: window.scrollY, warned: false };
        try { card.setPointerCapture(pointerId); } catch { /* el puntero ya no está */ }
        card.style.position = "relative";
        card.style.zIndex = "30";
        card.style.transform = "scale(1.03)";
        navigator.vibrate?.(15);
        setDraggingId(home.id);
        setSortAnnouncement(`Moviendo ${home.name}. Arrastra hasta otro hogar y suelta.`);
      }, event.pointerType === "mouse" ? 300 : 380),
    };
  };
  const onPressMove = (event) => {
    if (!drag.current) {
      if (press.current && Math.hypot(event.clientX - press.current.x, event.clientY - press.current.y) > 8) {
        window.clearTimeout(press.current.timer);
        press.current = null;
      }
      return;
    }
    event.preventDefault();
    const current = drag.current;
    if (current.card) current.card.style.transform = `translate(${event.clientX - current.startX}px, ${event.clientY - current.startY + window.scrollY - current.startScroll}px) scale(1.03)`;
    // El hogar arrastrado está debajo del dedo: se busca el primero que no sea él.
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
    current.targetId = allowed ? targetHome.id : null;
    current.after = allowed && sortedHomes.indexOf(sourceHome) < sortedHomes.indexOf(targetHome);
    setDropTargetId(allowed ? targetHome.id : null);
    if (event.clientY > window.innerHeight - 120) window.scrollBy(0, 12);
    if (event.clientY < 110) window.scrollBy(0, -12);
  };
  const onPressEnd = (event) => {
    if (drag.current) {
      justDragged.current = true;
      window.setTimeout(() => { justDragged.current = false; }, 50);
      if (drag.current.targetId) {
        const home = sortedHomes.find((row) => row.id === drag.current.homeId);
        const nextHomes = moveHomeInGroup(sortedHomes, drag.current.homeId, drag.current.targetId, drag.current.after);
        if (nextHomes) saveOrder(nextHomes, home?.name || "Hogar");
      }
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    }
    clearDrag();
  };
  // Tras arrastrar no se entra en el hogar.
  const swallowClickAfterDrag = (event) => {
    if (!justDragged.current && !drag.current) return;
    event.preventDefault();
    event.stopPropagation();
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
    const roleLabel = role === "OWNER" ? "Propietario" : role === "ADMIN" ? "Admin" : "Miembro";
    const grid = view === "grid";
    const photo = home.image ? `https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,${grid ? "w_600" : "w_200"}/${home.image}` : "";
    const star = <button className="rd-star" type="button" aria-label={`${isFavorite ? "Quitar de" : "Añadir a"} favoritos: ${home.name}`} aria-pressed={isFavorite} disabled={favoriteMutation.isPending || !isOnline} onClick={() => favoriteMutation.mutate({ homeId: home.id, isFavorite })}>{isFavorite ? <FaStar /> : <FaRegStar />}</button>;
    return (
      <div
        key={home.id}
        data-order-home={home.id}
        data-tour={index === 0 ? "home-card" : undefined}
        className={`${grid ? "rd-home-tile" : "rd-home-row"} ${draggingId === home.id ? "is-dragging" : ""} ${dropTargetId === home.id ? "is-drop-target" : ""}`}
        onPointerDown={(event) => onPressStart(event, home)}
        onPointerMove={onPressMove}
        onPointerUp={onPressEnd}
        onPointerCancel={clearDrag}
        onClickCapture={swallowClickAfterDrag}
        onContextMenu={(event) => event.preventDefault()}
      >
        {grid ? (
          <>
            <Link to={`/hogar/${home.id}`} className="rd-home-tile-link" aria-label={`Entrar en ${home.name}`} onKeyDown={(event) => moveWithKeyboard(event, home)} draggable={false}>
              <span className="rd-home-tile-pic">{photo ? <img src={photo} alt="" loading="lazy" draggable={false} /> : <MdOutlineHome aria-hidden="true" />}</span>
              <span className="rd-home-tile-meta"><b>{home.name}</b><small>{members} {members === 1 ? "miembro" : "miembros"}{premium ? <> · <span className="rd-plan">Premium</span></> : null}</small></span>
            </Link>
            {star}
          </>
        ) : (
          <>
            <Link to={`/hogar/${home.id}`} className="rd-row" aria-label={`Entrar en ${home.name}`} onKeyDown={(event) => moveWithKeyboard(event, home)} draggable={false}>
              <span className="rd-home-pic">{photo ? <img src={photo} alt="" loading="lazy" draggable={false} /> : <MdOutlineHome aria-hidden="true" />}</span>
              <span className="rd-row-text"><b>{home.name}</b><small>{members} {members === 1 ? "miembro" : "miembros"} · {roleLabel}{premium ? <> · <span className="rd-plan">Premium</span></> : null}</small></span>
            </Link>
            {star}
            <FiChevronRight className="rd-chev" aria-hidden="true" style={{ marginRight: 12 }} />
          </>
        )}
      </div>
    );
  };
  const renderGroup = (homes, offset) => view === "grid"
    ? <div className="rd-home-grid">{homes.map((home, index) => renderHome(home, offset + index))}</div>
    : <div className="rd-group" style={{ "--rd-indent": "80px" }}>{homes.map((home, index) => renderHome(home, offset + index))}</div>;

  return (
    <section className="rd-page" aria-labelledby="homes-title">
      <div className="rd-topbar">
        <div className="rd-seg rd-view-toggle" role="group" aria-label="Cómo ver los hogares">
          <button type="button" aria-pressed={view === "list"} aria-label="Ver en lista" title="Lista" onClick={() => changeView("list")}><FiList aria-hidden="true" /></button>
          <button type="button" aria-pressed={view === "grid"} aria-label="Ver en mosaico" title="Mosaico" onClick={() => changeView("grid")}><FiGrid aria-hidden="true" /></button>
        </div>
        <button type="button" className="rd-icon-btn" data-tour="home-create" onClick={openCreateHome} disabled={!isOnline} aria-label="Crear hogar" title={isOnline ? "Crear hogar" : "Crear hogares necesita conexión a internet"}><FiPlus aria-hidden="true" /></button>
      </div>
      <h1 className="rd-large" id="homes-title">Hogares</h1>
      {invitations.length > 0 && <div className="rd-invites" aria-label="Invitaciones pendientes">{invitations.map((invitation) => <CardInvitation key={invitation.id} data={invitation} />)}</div>}
      {(error || data?.success === false) && <div className="rd-empty"><p>No se han podido cargar los hogares. {data?.message || "Inténtalo de nuevo."}</p><button type="button" className="rd-btn tint" onClick={() => refetch()}>Reintentar</button></div>}
      {!sortedHomes.length && !error && data?.success !== false && <div className="rd-empty"><p>Crea tu primer hogar para empezar a organizar la compra.</p><button type="button" className="rd-btn fill" onClick={openCreateHome} disabled={!isOnline}><FiPlus aria-hidden="true" /> Crear hogar</button></div>}
      {favorites.length > 0 && <><h2 className="rd-group-title">Favoritos</h2>{renderGroup(favorites, 0)}</>}
      {others.length > 0 && <><h2 className="rd-group-title">{favorites.length ? "Otros hogares" : "Tus hogares"}</h2>{renderGroup(others, favorites.length)}</>}
      {sortedHomes.length > 1 && <p className="rd-hint">Mantén pulsado un hogar y arrástralo para cambiar el orden. Los favoritos van siempre arriba.</p>}
      <p className="ux-homes-status" role="status" aria-live="polite">{sortAnnouncement}</p>
      {showCreateHome && <ModalCreateHogar isOnline={isOnline} clickClose={() => setShowCreateHome(false)} />}
    </section>
  );
}
