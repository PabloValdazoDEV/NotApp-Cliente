// Revisión antes de añadir ingredientes a una lista de la compra.
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import ModalFrame from "../../Modal/ModalFrame";
import { applyShopping, previewShopping } from "../../../api/menuV2";
import { CATEGORY_LABELS } from "../../../constants/categories";
import { formatDay } from "../menuUtils";
import { Stepper } from "./shared";
import { errorMessage } from "./keys";

const lineState = (line) => ({
  checked: !line.pantry,
  quantity: line.quantity,
  // Parecidos: el usuario decide. Nunca se usa otro producto sin confirmarlo.
  choice: line.status === "similar" ? null : line.status === "found" ? "item" : "new",
  category: "",
});

export default function ShoppingSheet({ homeId, scope, isOnline, onClose, onOpenList }) {
  const queryClient = useQueryClient();
  const [listId, setListId] = useState(null);
  const [newTitle, setNewTitle] = useState(scope.defaultListTitle || "Compra del menú");
  const [includeAdded, setIncludeAdded] = useState(false);
  const [state, setState] = useState({});

  const body = scope.type === "recipe"
    ? { recipe_id: scope.recipeId, servings: scope.servings }
    : { start: scope.start, end: scope.end, include_added: includeAdded };
  const previewQuery = useQuery({
    queryKey: ["menuV2", homeId, "shoppingPreview", body, listId],
    queryFn: () => previewShopping(homeId, { ...body, list_id: listId && listId !== "new" ? listId : undefined }),
    enabled: isOnline,
    placeholderData: (previous) => previous,
    staleTime: 0,
  });
  const data = previewQuery.data;
  const lines = useMemo(() => data?.lines || [], [data]);
  const lists = data?.lists || [];

  // Lista por defecto: la primera sin completar (las favoritas van primero).
  useEffect(() => {
    if (listId || !data) return;
    const open = data.lists.find((list) => !list.done);
    setListId(open ? open.id : "new");
  }, [data, listId]);

  // Conserva lo que el usuario ya ha tocado si la vista previa se recarga.
  useEffect(() => {
    setState((current) => {
      const next = {};
      for (const line of lines) next[line.key] = current[line.key] || lineState(line);
      return next;
    });
  }, [lines]);

  const update = (key, patch) => setState((current) => ({ ...current, [key]: { ...current[key], ...patch } }));
  const review = lines.filter((line) => !line.pantry && line.status !== "found");
  const found = lines.filter((line) => !line.pantry && line.status === "found");
  const pantry = lines.filter((line) => line.pantry);
  const chosen = lines.filter((line) => state[line.key]?.checked);
  const undecided = chosen.filter((line) => !state[line.key]?.choice);

  const applyMutation = useMutation({
    mutationFn: (payload) => applyShopping(homeId, payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
      const created = response.created_items ? ` (${response.created_items} ${response.created_items === 1 ? "producto nuevo" : "productos nuevos"} en el catálogo)` : "";
      toast.success(`${response.added_lines} ${response.added_lines === 1 ? "producto añadido" : "productos añadidos"} a la lista${created}`);
      onOpenList?.(response.list_id);
      onClose();
    },
    onError: (error) => {
      toast.error(errorMessage(error));
      if (error.status === 409) previewQuery.refetch();
    },
  });
  const busy = applyMutation.isPending;

  const apply = () => {
    if (!isOnline) { toast.error("Añadir a la compra necesita conexión a internet"); return; }
    if (!chosen.length) { toast.error("Marca al menos un producto"); return; }
    if (undecided.length) { toast.error("Decide qué hacer con los productos parecidos"); return; }
    if (listId === "new" && !newTitle.trim()) { toast.error("Escribe el nombre de la lista nueva"); return; }
    applyMutation.mutate({
      list_id: listId !== "new" ? listId : undefined,
      new_list_title: listId === "new" ? newTitle.trim() : undefined,
      include_added: includeAdded,
      dish_ids: scope.type === "recipe" ? [] : (data?.dishes_included || []).map((dish) => dish.id),
      lines: chosen.map((line) => {
        const { quantity, choice, category } = state[line.key];
        const target = choice === "item" ? { item_id: line.item_id }
          : choice === "suggestion" ? { item_id: line.suggestion.id }
          : { create: { name: line.name, category: category || null } };
        return { ...target, quantity, detail: line.detail || null, ingredient_ids: line.ingredient_ids };
      }),
    });
  };

  const renderLine = (line) => {
    const current = state[line.key] || lineState(line);
    const off = !current.checked;
    return (
      <div className="mn-shop-line" key={line.key}>
        <label className="mn-shop-top">
          <input type="checkbox" checked={current.checked} onChange={(event) => update(line.key, { checked: event.target.checked })} />
          <span className={`mn-shop-name${off ? " is-off" : ""}`}>
            <b>{line.name}</b>
            <span>Hace falta: {line.needed || "—"}{line.sources?.length ? ` · ${line.sources.join(", ")}` : ""}</span>
            {line.in_list > 0 && <em>Ya hay {line.in_list} en esa lista: se sumará</em>}
          </span>
        </label>
        {current.checked && line.status === "similar" && line.suggestion && (
          <div className="mn-shop-choice" role="group" aria-label={`Qué producto usar para ${line.name}`}>
            <button type="button" aria-pressed={current.choice === "suggestion"} onClick={() => update(line.key, { choice: "suggestion" })}>Usar «{line.suggestion.name}»</button>
            <button type="button" aria-pressed={current.choice === "new"} onClick={() => update(line.key, { choice: "new" })}>Crear «{line.name}»</button>
          </div>
        )}
        {current.checked && (
          <div className="mn-shop-bottom">
            <span className="mn-help">{line.detail ? `Se apunta: ${line.detail}` : " "}</span>
            {current.choice === "new" && (
              <select aria-label={`Categoría de ${line.name}`} value={current.category} onChange={(event) => update(line.key, { category: event.target.value })}>
                <option value="">Sin categoría</option>
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            )}
            <Stepper small value={current.quantity} min={1} max={999} label={`Unidades de ${line.name}`} onChange={(value) => update(line.key, { quantity: value })} />
          </div>
        )}
      </div>
    );
  };

  const section = (title, list, className, help) => list.length > 0 && (
    <section className="mn-shop-section">
      <div><h3 className={className}>{title}</h3><span>{help}</span></div>
      <div className="mn-shop-box">{list.map(renderLine)}</div>
    </section>
  );

  const footer = (
    <div className="mn-sheet-actions">
      <span className="mn-actions-note">{chosen.length} {chosen.length === 1 ? "producto marcado" : "productos marcados"}</span>
      <div className="mn-actions-main">
        <button type="button" className="mn-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
        <button type="button" className="mn-primary" onClick={apply} disabled={busy || !chosen.length || !isOnline || previewQuery.isFetching}>
          {busy ? "Añadiendo…" : "Añadir a la lista"}
        </button>
      </div>
    </div>
  );

  const included = data?.dishes_included || [];
  const alreadyAdded = data?.dishes_already_added || [];

  return (
    <ModalFrame title="Añadir a la compra" onClose={onClose} busy={busy} width="620px" footer={footer}>
      <div className="mn-sheet">
        <p className="mn-help" style={{ fontSize: 13 }}>
          {scope.type === "recipe"
            ? `${scope.name} · ${scope.servings} ${scope.servings === 1 ? "ración" : "raciones"}`
            : `${scope.label}: ${included.length} ${included.length === 1 ? "plato con receta" : "platos con receta"}`}
          . Las cantidades se suman y se redondean a envases habituales.
        </p>

        {!isOnline && <p className="mn-offline">Sin conexión. La compra se puede preparar cuando vuelvas a tener internet.</p>}
        {previewQuery.isError && <p className="mn-offline">{errorMessage(previewQuery.error, "No se ha podido preparar la compra.")}</p>}

        {alreadyAdded.length > 0 && !includeAdded && (
          <div className="mn-banner">
            <span>{alreadyAdded.length === 1 ? "Un plato ya se añadió" : `${alreadyAdded.length} platos ya se añadieron`} a la compra y no se vuelve a sumar: {alreadyAdded.map((dish) => `${dish.title} (${formatDay(dish.date, { weekday: "short", day: "numeric" })})`).join(", ")}.</span>
            <button type="button" className="mn-link" onClick={() => setIncludeAdded(true)}>Sumarlos otra vez</button>
          </div>
        )}
        {includeAdded && (
          <div className="mn-banner">
            <span>Se incluyen también los platos que ya estaban en la compra.</span>
            <button type="button" className="mn-link" onClick={() => setIncludeAdded(false)}>No incluirlos</button>
          </div>
        )}

        <div className="mn-row">
          <label className="mn-field">Lista
            <select value={listId || ""} onChange={(event) => setListId(event.target.value)} disabled={!data}>
              {lists.map((list) => <option key={list.id} value={list.id}>{list.fav ? "★ " : ""}{list.title}{list.done ? " (completada)" : ` · ${list.pending} pendientes`}</option>)}
              <option value="new">+ Lista nueva</option>
            </select>
          </label>
          {listId === "new" && (
            <label className="mn-field">Nombre de la lista nueva
              <input value={newTitle} onChange={(event) => setNewTitle(event.target.value)} maxLength={80} />
            </label>
          )}
        </div>

        {previewQuery.isLoading && <p className="mn-help">Calculando ingredientes…</p>}
        {data && !lines.length && (
          <p className="mn-empty-note">
            {scope.type === "recipe" ? "Esta receta no tiene ingredientes." : "No hay ingredientes que añadir: en este periodo no hay platos con receta pendientes de comprar."}
          </p>
        )}
        {undecided.length > 0 && <p className="mn-offline">Hay {undecided.length} {undecided.length === 1 ? "producto parecido" : "productos parecidos"} en tu catálogo. Elige si usarlo o crear uno nuevo.</p>}

        {section("Revisar", review, "is-review", "Productos parecidos o nuevos")}
        {section("En tu catálogo", found, "", `${found.length}`)}
        {section("Despensa", pantry, "is-pantry", "Sin marcar: seguramente ya lo tienes")}
      </div>
    </ModalFrame>
  );
}
