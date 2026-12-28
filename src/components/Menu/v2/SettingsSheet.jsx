// Ajustes del menú: tipos de comida y personas de casa sin cuenta.
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdDeleteOutline, MdDragIndicator } from "react-icons/md";
import SwipeRow from "../../Shopping/SwipeRow";
import ModalFrame from "../../Modal/ModalFrame";
import {
  createDiner, createMealType, deleteDiner, deleteMealType, reorderMealTypes, updateDiner, updateMealType,
} from "../../../api/menuV2";
import { Avatar, Switch } from "./shared";
import { errorMessage } from "./keys";
import { PreferencesEditor } from "./PreferencesEditor";

const TABS = [
  { id: "types", label: "Comidas" },
  { id: "people", label: "Personas" },
  { id: "ai", label: "Para la IA" },
];

function useAction(homeId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ run }) => run(),
    onSuccess: (response, { success }) => {
      queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
      const message = typeof success === "function" ? success(response) : success;
      if (message) toast.success(message);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

function MealTypesTab({ homeId, mealTypes, action, disabled }) {
  const [name, setName] = useState("");
  const [time, setTime] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const drag = useRef(null);

  const saveOrder = (ids) => action.mutate({ run: () => reorderMealTypes(homeId, ids) });
  const moveTo = (sourceId, targetId) => {
    const ids = mealTypes.map((type) => type.id);
    const from = ids.indexOf(sourceId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0 || from === to) return;
    ids.splice(from, 1);
    ids.splice(to, 0, sourceId);
    saveOrder(ids);
  };
  // Arrastrar desde ⋮⋮ para ordenar; con el teclado, flechas arriba y abajo.
  const onGripDown = (event, type) => {
    if (disabled || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: type.id, y: event.clientY, row: event.currentTarget.closest("[data-meal-row]") };
    setDragId(type.id);
  };
  const onGripMove = (event) => {
    const current = drag.current;
    if (!current) return;
    current.row.style.transform = `translateY(${event.clientY - current.y}px)`;
    const target = document.elementsFromPoint(event.clientX, event.clientY)
      .map((element) => element.closest("[data-meal-row]"))
      .find((element) => element && element.dataset.mealRow !== current.id);
    setOverId(target?.dataset.mealRow || null);
    current.target = target?.dataset.mealRow || null;
  };
  const onGripUp = () => {
    const current = drag.current;
    if (!current) return;
    current.row.style.transform = "";
    if (current.target) moveTo(current.id, current.target);
    drag.current = null;
    setDragId(null);
    setOverId(null);
  };
  const onGripKey = (event, index) => {
    if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const target = mealTypes[index + (event.key === "ArrowUp" ? -1 : 1)];
    if (target) moveTo(mealTypes[index].id, target.id);
  };
  const add = (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    action.mutate(
      { run: () => createMealType(homeId, { name: name.trim(), default_time: time || null }), success: `«${name.trim()}» añadida` },
      { onSuccess: () => { setName(""); setTime(""); setAdding(false); } },
    );
  };

  return (
    <div className="mn-sheet">
      <div className="rd-sg-box rd-meal-list">
        {mealTypes.map((type, index) => (
          <div key={type.id} data-meal-row={type.id} className={`rd-meal-wrap${dragId === type.id ? " is-dragging" : ""}${overId === type.id ? " is-over" : ""}`}>
            <SwipeRow disabled={disabled || Boolean(dragId)} actions={[{ label: "Quitar", className: "is-red", icon: <MdDeleteOutline aria-hidden="true" />, onClick: () => setConfirming(type.id) }]}>
              <div className={`rd-meal-row${type.active ? "" : " is-off"}`}>
                <button type="button" className="rd-meal-grip" aria-label={`Mover ${type.name}. Usa las flechas arriba y abajo.`} disabled={disabled} onPointerDown={(event) => onGripDown(event, type)} onPointerMove={onGripMove} onPointerUp={onGripUp} onPointerCancel={onGripUp} onKeyDown={(event) => onGripKey(event, index)}><MdDragIndicator aria-hidden="true" /></button>
                <input
                  type="text"
                  className="rd-meal-name"
                  aria-label={`Nombre de ${type.name}`}
                  defaultValue={type.name}
                  maxLength={40}
                  disabled={disabled}
                  onBlur={(event) => {
                    const value = event.target.value.trim();
                    if (!value) { event.target.value = type.name; return; }
                    if (value !== type.name) action.mutate({ run: () => updateMealType(type.id, { name: value }) });
                  }}
                />
                <input
                  type="time"
                  className="rd-meal-time"
                  aria-label={`Hora de ${type.name}`}
                  defaultValue={type.default_time || ""}
                  disabled={disabled}
                  onBlur={(event) => {
                    const value = event.target.value || null;
                    if (value !== (type.default_time || null)) action.mutate({ run: () => updateMealType(type.id, { default_time: value }) });
                  }}
                />
                <Switch checked={type.active} label={`Mostrar ${type.name} en el menú`} disabled={disabled} onChange={(active) => action.mutate({ run: () => updateMealType(type.id, { active }) })} />
              </div>
            </SwipeRow>
            {confirming === type.id && (
              <div className="mn-banner rd-meal-confirm">
                <span>¿Quitar «{type.name}»? Si tiene platos guardados, se oculta y los platos se conservan.</span>
                <div className="mn-bottom-row">
                  <button type="button" className="mn-secondary" onClick={() => setConfirming(null)}>Cancelar</button>
                  <button type="button" className="mn-danger" disabled={disabled} onClick={() => action.mutate(
                    { run: () => deleteMealType(type.id), success: (response) => response.message || `«${type.name}» quitada` },
                    { onSuccess: () => setConfirming(null) },
                  )}>Quitar</button>
                </div>
              </div>
            )}
          </div>
        ))}
        {adding ? (
          <form className="rd-meal-row rd-meal-new" onSubmit={add}>
            <input className="rd-meal-name" aria-label="Nombre de la nueva comida" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej.: Almuerzo" maxLength={40} disabled={disabled} autoFocus />
            <input className="rd-meal-time" type="time" aria-label="Hora de la nueva comida" value={time} onChange={(event) => setTime(event.target.value)} disabled={disabled} />
            <button type="submit" className="rd-sr-inline-btn" disabled={disabled || !name.trim()}>Añadir</button>
          </form>
        ) : (
          <button type="button" className="rd-sr rd-sr-link rd-meal-add" disabled={disabled} onClick={() => setAdding(true)}>＋ Añadir comida</button>
        )}
      </div>
      <p className="mn-help">Toca el nombre o la hora para cambiarlos. Arrastra ⋮⋮ para ordenar y desliza una comida a la izquierda para quitarla. Las apagadas no salen en el menú, pero guardan sus platos.</p>
    </div>
  );
}

function PeopleTab({ homeId, setup, people, action, disabled }) {
  const [name, setName] = useState("");
  const [confirming, setConfirming] = useState(null);
  const { limits } = setup;
  const atLimit = limits.diners_count >= limits.max_diners;

  const add = (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    action.mutate(
      { run: () => createDiner(homeId, { name: name.trim(), kind: "HOUSEHOLD" }), success: `${name.trim()} añadido` },
      { onSuccess: () => setName("") },
    );
  };

  return (
    <div className="mn-sheet">
      <p className="mn-help">Añade a quien vive en casa pero no usa NotApp (por ejemplo, un niño) para poder marcarlo en los platos. Para invitados puntuales usa «Personas extra» en cada plato.</p>
      <div className="mn-settings-list">
        {people.map((person) => (
          <div key={person.key}>
            <div className="mn-person-row">
              <Avatar person={person} />
              {person.type === "user" ? (
                <span><b>{person.fullName}</b><small>Miembro con cuenta</small></span>
              ) : (
                <span>
                  <input
                    type="text"
                    className="mn-input"
                    style={{ minHeight: 38, fontWeight: 600 }}
                    aria-label={`Nombre de ${person.fullName}`}
                    defaultValue={person.fullName}
                    maxLength={60}
                    disabled={disabled}
                    onBlur={(event) => {
                      const value = event.target.value.trim();
                      if (!value) { event.target.value = person.fullName; return; }
                      if (value !== person.fullName) action.mutate({ run: () => updateDiner(person.id, { name: value }) });
                    }}
                  />
                  <small>{person.sub}</small>
                </span>
              )}
              {person.type === "diner" && (
                <button type="button" className="mn-icon" aria-label={`Quitar a ${person.fullName}`} disabled={disabled} onClick={() => setConfirming(person.id)}><MdDeleteOutline /></button>
              )}
            </div>
            {confirming === person.id && (
              <div className="mn-banner" style={{ marginBottom: 8 }}>
                <span>¿Quitar a {person.fullName}? Desaparecerá de los platos donde estaba marcado.</span>
                <div className="mn-bottom-row">
                  <button type="button" className="mn-secondary" onClick={() => setConfirming(null)}>Cancelar</button>
                  <button type="button" className="mn-danger" disabled={disabled} onClick={() => action.mutate({ run: () => deleteDiner(person.id), success: `${person.fullName} quitado` }, { onSuccess: () => setConfirming(null) })}>Quitar</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      <form className="mn-inline-form" onSubmit={add}>
        <input className="mn-input" aria-label="Nombre de la persona" value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre de la persona" maxLength={60} disabled={disabled || atLimit} />
        <button type="submit" className="mn-secondary" disabled={disabled || atLimit || !name.trim()}>Añadir</button>
      </form>
      <p className="mn-help">{limits.diners_count} de {limits.max_diners} personas sin cuenta en tu plan.{atLimit ? " Has llegado al máximo." : ""}</p>
    </div>
  );
}

export default function SettingsSheet({ homeId, setup, people, isOnline, onClose }) {
  const [tab, setTab] = useState("types");
  const action = useAction(homeId);
  const disabled = !isOnline || action.isPending;
  const { limits } = setup;

  return (
    <ModalFrame title="Ajustes del menú" onClose={onClose} width="620px" sheet cancelLabel="Cerrar" detent="expand" className="rd-settings-sheet">
      <div className="mn-sheet">
        <div className="mn-tabs" role="tablist" style={{ maxWidth: "none", gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))` }}>
          {TABS.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)}>{item.label}</button>)}
        </div>
        {!isOnline && <p className="mn-offline">Sin conexión. Los ajustes se pueden cambiar cuando vuelvas a tener internet.</p>}
        {tab === "types" && <MealTypesTab homeId={homeId} mealTypes={setup.meal_types} action={action} disabled={disabled} />}
        {tab === "people" && <PeopleTab homeId={homeId} setup={setup} people={people} action={action} disabled={disabled} />}
        {tab === "ai" && (
          <>
            <PreferencesEditor homeId={homeId} value={setup.preferences || ""} isOnline={isOnline} />
          </>
        )}
        <p className="mn-help">Plan {limits.plan === "FREE" ? "gratuito" : "Premium"}: {limits.recipes_count} de {limits.max_recipes} recetas guardadas.</p>
      </div>
    </ModalFrame>
  );
}
