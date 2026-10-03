import { useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import ModalFrame from "../Modal/ModalFrame";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import { carryMissingItems, getCarryMissingOptions } from "../../api/shoppingCompletion";
import { createMutationId } from "../../utils/offlineShopping";
import { getActiveCarryLists, getMissingShoppingItems, getRemainingQuantity, isShoppingComplete } from "../../utils/shoppingCompletion";
import "./ShoppingLook.css";

export default function CarryMissingDialog({ hogar_id, list_id, items = [], sourceTitle = "", onClose, onCarried }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState("new");
  const [title, setTitle] = useState(`Pendientes de ${sourceTitle || "la compra"}`.slice(0, 80));
  const [targetId, setTargetId] = useState("");
  const [error, setError] = useState("");
  const mutationId = useRef(createMutationId());
  const panelId = useId();
  const options = useQuery({
    queryKey: ["carryMissingOptions", list_id],
    queryFn: () => getCarryMissingOptions(list_id),
    staleTime: 0,
  });
  const missing = getMissingShoppingItems(items);
  const complete = isShoppingComplete(items);
  const targets = getActiveCarryLists(options.data?.targets || [], list_id, hogar_id);
  const selectedTargetId = targetId || targets[0]?.id || "";
  const previousCarry = options.data?.carry;
  const mutation = useMutation({
    mutationFn: carryMissingItems,
    onSuccess(response) {
      if (response?.success === false) {
        setError(response.message || "No se ha podido guardar lo que falta");
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["getListHome", hogar_id] });
      queryClient.invalidateQueries({ queryKey: ["carryMissingOptions", list_id] });
      if (response.list?.id) queryClient.invalidateQueries({ queryKey: ["getList", response.list.id] });
      onCarried?.(response);
      onClose();
    },
    onError() { setError("No se ha podido guardar. Puedes volver a intentarlo."); },
  });
  const submit = () => {
    if (!navigator.onLine) { setError("Necesitas conexión para guardar los productos en otra lista."); return; }
    if (!complete || !missing.length) { setError("La compra ha cambiado. Revisa los productos pendientes antes de continuar."); return; }
    if (mode === "new" && (!title.trim() || title.trim().length > 80)) { setError("Escribe un nombre de hasta 80 caracteres."); return; }
    if (mode === "existing" && !targets.some((target) => target.id === selectedTargetId)) { setError("Elige una lista activa de este hogar."); return; }
    setError("");
    mutation.mutate({
      list_id, mode,
      ...(mode === "new" ? { title: title.trim() } : { target_list_id: selectedTargetId }),
      clientMutationId: mutationId.current,
    });
  };
  const footer = previousCarry ? (
    <div className="notapp-shopping-dialog-footer"><ButtonSecondary onClick={onClose}>Cerrar</ButtonSecondary><ButtonGeneral onClick={() => { onClose(); navigate(`/hogar/${hogar_id}/${previousCarry.target_list_id}/add`); }}>Ver lista</ButtonGeneral></div>
  ) : (
    <div className="notapp-shopping-dialog-footer">
      <ButtonSecondary type="button" onClick={onClose} disabled={mutation.isPending}>Cancelar</ButtonSecondary>
      <ButtonGeneral type="button" onClick={submit} loading={mutation.isPending} disabled={options.isLoading || options.data?.success === false || !complete || !missing.length}>{mode === "existing" ? "Añadir a lista" : "Crear lista"}</ButtonGeneral>
    </div>
  );
  const setTab = (nextMode) => { if (nextMode === "existing" && !targets.length) return; setMode(nextMode); setError(""); };

  return (
    <ModalFrame title="Lo que falta" onClose={onClose} busy={mutation.isPending} footer={footer} className="notapp-carry-dialog" width="420px">
      {previousCarry ? <p className="notapp-shopping-dialog-note">Lo que faltaba ya está guardado en otra lista. La compra original se conserva.</p> : (
        <>
          <ul className="notapp-carry-products" aria-label="Productos no comprados">{missing.map((row) => <li key={row.id}><span>{row.item?.name || "Producto"}</span><b>×{getRemainingQuantity(row)}</b></li>)}</ul>
          <div className="notapp-carry-tabs" role="tablist" aria-label="Dónde guardar lo que falta" onKeyDown={(event) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) || !targets.length) return;
            event.preventDefault(); const next = event.key === "Home" ? "new" : event.key === "End" ? "existing" : mode === "new" ? "existing" : "new";
            setTab(next); event.currentTarget.querySelector(`[data-mode="${next}"]`)?.focus();
          }}>
            <button id={`${panelId}-new-tab`} type="button" role="tab" data-mode="new" aria-controls={`${panelId}-new`} aria-selected={mode === "new"} tabIndex={mode === "new" ? 0 : -1} onClick={() => setTab("new")}>Nueva lista</button>
            <button id={`${panelId}-existing-tab`} type="button" role="tab" data-mode="existing" aria-controls={`${panelId}-existing`} aria-selected={mode === "existing"} tabIndex={mode === "existing" ? 0 : -1} disabled={!targets.length || options.isLoading} onClick={() => setTab("existing")}>Lista activa</button>
          </div>
          <div id={`${panelId}-new`} role="tabpanel" aria-labelledby={`${panelId}-new-tab`} hidden={mode !== "new"}>
            <label className="notapp-carry-field">Nombre de la lista<input type="text" value={title} maxLength={80} required disabled={mutation.isPending} onChange={(event) => { setTitle(event.target.value); setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } }} /></label>
          </div>
          <div id={`${panelId}-existing`} role="tabpanel" aria-labelledby={`${panelId}-existing-tab`} hidden={mode !== "existing"}>
            <label className="notapp-carry-field">Lista de destino<select value={selectedTargetId} disabled={mutation.isPending} onChange={(event) => { setTargetId(event.target.value); setError(""); }}>{targets.map((target) => <option key={target.id} value={target.id}>{target.title}</option>)}</select></label>
          </div>
          {options.isLoading ? <p className="notapp-carry-note" role="status">Buscando listas activas…</p> : !targets.length && <p className="notapp-carry-note">No hay listas activas en este hogar.</p>}
          {options.data?.success === false && <p className="notapp-shopping-dialog-error" role="alert">{options.data.message}<button type="button" className="block min-h-11 text-blue-600" onClick={() => options.refetch()}>Reintentar</button></p>}
          {!complete && <p className="notapp-shopping-dialog-error" role="alert">Hay productos pendientes. Termina de revisar la compra.</p>}
          <p className="notapp-carry-note">La compra original se conserva.</p>
        </>
      )}
      {error && <p className="notapp-shopping-dialog-error" role="alert">{error}</p>}
    </ModalFrame>
  );
}
