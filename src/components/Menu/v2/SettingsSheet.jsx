// Ajustes del menú: tipos de comida y personas de casa sin cuenta.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdArrowDownward, MdArrowUpward, MdDeleteOutline } from "react-icons/md";
import ModalFrame from "../../Modal/ModalFrame";
import {
  createDiner, createMealType, deleteDiner, deleteMealType, reorderMealTypes, updateDiner, updateMealType,
} from "../../../api/menuV2";
import { Avatar, Switch } from "./shared";
import { errorMessage } from "./keys";
import { PreferencesEditor } from "./PreferencesEditor";

const TABS = [
  { id: "types", label: "Comidas" },
  { id: "people", label: "Personas de casa" },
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
  const [confirming, setConfirming] = useState(null);

  const move = (index, delta) => {
    const ids = mealTypes.map((type) => type.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + delta, 0, id);
    action.mutate({ run: () => reorderMealTypes(homeId, ids) });
  };
  const add = (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    action.mutate(
      { run: () => createMealType(homeId, { name: name.trim(), default_time: time || null }), success: `«${name.trim()}» añadida` },
      { onSuccess: () => { setName(""); setTime(""); } },
    );
  };

  return (
    <div className="mn-sheet">
      <p className="mn-help">Pon el nombre y la hora que uséis en casa. Las desactivadas no aparecen en el menú, pero conservan sus platos.</p>
      <div className="mn-settings-list">
        {mealTypes.map((type, index) => (
          <div key={type.id}>
            <div className={`mn-type-row${type.active ? "" : " is-off"}`}>
              <input
                type="text"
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
                aria-label={`Hora de ${type.name}`}
                defaultValue={type.default_time || ""}
                disabled={disabled}
                onBlur={(event) => {
                  const value = event.target.value || null;
                  if (value !== (type.default_time || null)) action.mutate({ run: () => updateMealType(type.id, { default_time: value }) });
                }}
              />
              <Switch checked={type.active} label={`Mostrar ${type.name} en el menú`} disabled={disabled} onChange={(active) => action.mutate({ run: () => updateMealType(type.id, { active }) })} />
              <button type="button" className="mn-icon" aria-label={`Subir ${type.name}`} disabled={disabled || index === 0} onClick={() => move(index, -1)}><MdArrowUpward /></button>
              <button type="button" className="mn-icon" aria-label={`Bajar ${type.name}`} disabled={disabled || index === mealTypes.length - 1} onClick={() => move(index, 1)}><MdArrowDownward /></button>
              <button type="button" className="mn-icon" aria-label={`Quitar ${type.name}`} disabled={disabled} onClick={() => setConfirming(type.id)}><MdDeleteOutline /></button>
            </div>
            {confirming === type.id && (
              <div className="mn-banner" style={{ marginBottom: 8 }}>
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
      </div>
      <form className="mn-inline-form" onSubmit={add}>
        <input className="mn-input" aria-label="Nombre de la nueva comida" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej.: Almuerzo, Recena…" maxLength={40} disabled={disabled} />
        <input className="mn-input" style={{ width: 110, flex: "0 0 110px" }} type="time" aria-label="Hora de la nueva comida" value={time} onChange={(event) => setTime(event.target.value)} disabled={disabled} />
        <button type="submit" className="mn-secondary" disabled={disabled || !name.trim()}>Añadir</button>
      </form>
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
    <ModalFrame title="Ajustes del menú" onClose={onClose} width="620px">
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
