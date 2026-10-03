import { useState } from "react";
import { Link } from "react-router";
import { MdOutlineShoppingCartCheckout, MdEditNote } from "react-icons/md";
import CarryMissingDialog from "../Shopping/CarryMissingDialog";
import { getShoppingSummary, isShoppingComplete } from "../../utils/shoppingCompletion";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import toast from "react-hot-toast";
import { user } from "../../store/userAtom";
import { undoCarryMissingItems } from "../../api/shoppingCompletion";
import { createMutationId } from "../../utils/offlineShopping";
import { writeOfflineCache } from "../../utils/offlineStorage";
import "./CardList.css";

export default function CardList({ data, onListCreated }) {
  const isOnline = useOnlineStatus();
  const queryClient = useQueryClient();
  const currentUser = useAtomValue(user);
  const [showCarryDialog, setShowCarryDialog] = useState(false);
  const [copied, setCopied] = useState(false);
  const items = data.itemsList || [];
  const summary = getShoppingSummary(items);
  const isComplete = isShoppingComplete(items);
  const hasCopy = copied || data.has_not_found_copy || Boolean(data.not_found_copy_list_id);
  const canCarry = isComplete && summary.missing > 0 && !hasCopy;
  const createdAt = new Date(data.createdAt);
  const date = Number.isNaN(createdAt.getTime()) ? "" : new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" }).format(createdAt);
  const percent = (quantity) => summary.total ? quantity / summary.total * 100 : 0;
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

  return (
    <article className="ux-list-card">
      <div className="ux-list-card-heading"><div><h3>{data.title}</h3>{date && <p className="ux-list-card-date">Creada el {date}</p>}</div><span className={`ux-list-card-badge ${isComplete ? "is-done" : ""}`}>{isComplete ? "Finalizada" : summary.total ? "En curso" : "Vacía"}</span></div>
      <div className="ux-list-card-progress" role="img" aria-label={`${summary.purchased} unidades compradas, ${summary.pending} pendientes y ${summary.missing} no compradas, de ${summary.total}`}>
        <span className="is-purchased" style={{ width: `${percent(summary.purchased)}%` }} /><span className="is-pending" style={{ width: `${percent(summary.pending)}%` }} /><span className="is-missing" style={{ width: `${percent(summary.missing)}%` }} />
      </div>
      {summary.total ? <div className="ux-list-card-summary"><span>{summary.purchased} {summary.purchased === 1 ? "comprada" : "compradas"}</span><span>{summary.pending} {summary.pending === 1 ? "pendiente" : "pendientes"}</span><span>{summary.missing} {summary.missing === 1 ? "no comprada" : "no compradas"}</span></div> : <p className="ux-list-card-empty">Añade productos para preparar la compra.</p>}
      <div className="ux-list-card-actions" data-tour="list-card-actions"><Link data-tour="list-card-do" to={`/hogar/${data.home_id}/${data.id}/do`} className="ux-list-card-primary"><MdOutlineShoppingCartCheckout aria-hidden="true" /> Comprar</Link><Link data-tour="list-card-edit" to={`/hogar/${data.home_id}/${data.id}/add`} className="ux-list-card-secondary"><MdEditNote aria-hidden="true" /> Preparar</Link></div>
      {canCarry && <button type="button" className="ux-list-card-follow-up" disabled={!isOnline} title={isOnline ? "Preparar siguiente compra" : "Preparar la siguiente compra necesita conexión"} onClick={() => setShowCarryDialog(true)}>Continuar con lo no comprado</button>}
      {hasCopy && summary.missing > 0 && <p className="ux-list-card-receipt">Siguiente compra preparada</p>}
      {showCarryDialog && <CarryMissingDialog hogar_id={data.home_id} list_id={data.id} items={items} sourceTitle={data.title} onClose={() => setShowCarryDialog(false)} onCarried={onCarried} />}
    </article>
  );
}
