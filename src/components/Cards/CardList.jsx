import { useState } from "react";
import { Link } from "react-router";
import { MdOutlineShoppingCartCheckout } from "react-icons/md";
import { FiCheck, FiChevronRight } from "react-icons/fi";
import CarryMissingDialog from "../Shopping/CarryMissingDialog";
import { getShoppingSummary, isShoppingComplete } from "../../utils/shoppingCompletion";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import toast from "react-hot-toast";
import { user } from "../../store/userAtom";
import { undoCarryMissingItems } from "../../api/shoppingCompletion";
import { finishList } from "../../api/list";
import { createMutationId, getItemStatus, ITEM_STATUSES } from "../../utils/offlineShopping";
import { writeOfflineCache } from "../../utils/offlineStorage";
import "./CardList.css";

export default function CardList({ data, onListCreated, compact = false }) {
  const isOnline = useOnlineStatus();
  const queryClient = useQueryClient();
  const currentUser = useAtomValue(user);
  const [showCarryDialog, setShowCarryDialog] = useState(false);
  const [copied, setCopied] = useState(false);
  const items = data.itemsList || [];
  const summary = getShoppingSummary(items);
  const isComplete = isShoppingComplete(items);
  const hasCopy = copied || data.has_not_found_copy || Boolean(data.not_found_copy_list_id);
  // Cerrada sin pasar lo que falta a otra lista (se guarda en el servidor: listCheck).
  // closedOverride: lo que acaba de pulsar el usuario; si no, lo que diga el servidor.
  const [closedOverride, setClosed] = useState(null);
  const closed = closedOverride ?? Boolean(data.listCheck);
  const [closing, setClosing] = useState(false);
  const needsDecision = isComplete && summary.missing > 0 && !hasCopy && !closed;
  const closeList = async () => {
    setClosing(true);
    const response = await finishList(data.id, true);
    setClosing(false);
    if (response.success === false) { toast.error(response.message); return; }
    setClosed(true);
    toast((notice) => <span className="flex items-center gap-3 text-sm"><span>Compra cerrada</span><button type="button" className="min-h-11 font-semibold text-blue-600" onClick={async () => {
      const undone = await finishList(data.id, false);
      if (undone.success === false) { toast.error(undone.message); return; }
      setClosed(false);
      toast.dismiss(notice.id);
    }}>Deshacer</button></span>, { duration: 6000 });
  };
  const createdAt = new Date(data.createdAt);
  const daysAgo = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(createdAt).setHours(0, 0, 0, 0)) / 86400000);
  const date = Number.isNaN(createdAt.getTime()) ? "" : daysAgo === 0 ? "Hoy" : daysAgo === 1 ? "Ayer" : new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(createdAt).replace(".", "");
  const onCarried = (response) => {
    const receipt = response.carry || { target_list_id: response.list?.id };
    setCopied(true);
    writeOfflineCache(currentUser?.id, `list-carry:${data.id}`, receipt);
    onListCreated?.(response);
    toast((notice) => <span className="flex items-center gap-3 text-sm"><span>Lo que falta, guardado en «{response.list?.title || "otra lista"}»</span>{receipt.id && <button type="button" className="min-h-11 font-semibold text-blue-600" onClick={async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      const undone = await undoCarryMissingItems({ list_id: data.id, carry_id: receipt.id, clientMutationId: createMutationId() });
      if (undone.success === false) { button.disabled = false; toast.error(undone.message); return; }
      setCopied(false);
      writeOfflineCache(currentUser?.id, `list-carry:${data.id}`, null);
      queryClient.invalidateQueries({ queryKey: ["carryMissingOptions", data.id] });
      queryClient.invalidateQueries({ queryKey: ["getListHome", data.home_id] });
      queryClient.invalidateQueries({ queryKey: ["getList", receipt.target_list_id] });
      onListCreated?.(undone);
      toast.dismiss(notice.id);
      toast.success("Traslado deshecho");
    }}>Deshacer</button>}</span>, { duration: 8000 });
  };

  // Contadores en productos, igual que dentro de la compra.
  const counts = items.reduce((total, item) => {
    const status = getItemStatus(item);
    if (status === ITEM_STATUSES.FOUND) total.found += 1;
    else if (status === ITEM_STATUSES.NOT_FOUND) total.missing += 1;
    else total.pending += 1;
    return total;
  }, { found: 0, pending: 0, missing: 0 });
  const productPercent = (value) => items.length ? value / items.length * 100 : 0;
  const doUrl = `/hogar/${data.home_id}/${data.id}/do`;
  const addUrl = `/hogar/${data.home_id}/${data.id}/add`;
  const dialog = showCarryDialog && <CarryMissingDialog hogar_id={data.home_id} list_id={data.id} items={items} sourceTitle={data.title} onClose={() => setShowCarryDialog(false)} onCarried={onCarried} />;

  if (compact) {
    return (
      <Link to={doUrl} className="rd-row">
        <span className="rd-done-check"><FiCheck aria-hidden="true" /></span>
        <span className="rd-row-text"><b>{data.title}</b><small>Compra finalizada · {items.length} {items.length === 1 ? "producto" : "productos"}{hasCopy && summary.missing > 0 ? " · lo que faltaba está en otra lista" : closed && summary.missing > 0 ? " · cerrada sin lo que faltaba" : ""}</small></span>
        <FiChevronRight className="rd-chev" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <article className="rd-list-card">
      <Link to={isComplete ? doUrl : addUrl} className="rd-list-head"><b>{data.title}</b>{date && <small>{date}</small>}</Link>
      {items.length > 0 ? <>
        <div className="rd-progress" role="img" aria-label={`${counts.found} en la cesta, ${counts.pending} pendientes y ${counts.missing} no encontrados, de ${items.length} productos`}>
          <span className="is-purchased" style={{ width: `${productPercent(counts.found)}%` }} /><span className="is-pending" style={{ width: `${productPercent(counts.pending)}%` }} /><span className="is-missing" style={{ width: `${productPercent(counts.missing)}%` }} />
        </div>
        <p className="rd-list-meta">{counts.found} en la cesta · {counts.pending} {counts.pending === 1 ? "pendiente" : "pendientes"}{counts.missing ? ` · ${counts.missing} no ${counts.missing === 1 ? "encontrado" : "encontrados"}` : ""}</p>
      </> : <p className="rd-list-meta">Añade productos para preparar la compra.</p>}
      {needsDecision ? (
        <div className="rd-list-decision" role="group" aria-label="Qué hacer con lo que no se ha comprado">
          <p>{summary.missing === 1 ? "Falta 1 unidad por comprar." : `Faltan ${summary.missing} unidades por comprar.`}</p>
          <div className="rd-list-actions">
            <button type="button" className="rd-btn fill wide" disabled={!isOnline || closing} title={isOnline ? undefined : "Necesita conexión"} onClick={() => setShowCarryDialog(true)}>Continuar con otra compra</button>
            <button type="button" className="rd-btn gray" disabled={!isOnline || closing} onClick={closeList}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div className="rd-list-actions" data-tour="list-card-actions">
          <Link data-tour="list-card-do" to={doUrl} className="rd-btn fill wide"><MdOutlineShoppingCartCheckout aria-hidden="true" /> Comprar</Link>
          <Link data-tour="list-card-edit" to={addUrl} className="rd-btn tint wide">Preparar</Link>
        </div>
      )}
      {dialog}
    </article>
  );
}
