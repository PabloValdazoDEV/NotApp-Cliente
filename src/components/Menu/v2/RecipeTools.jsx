// Herramientas de una receta: reemplazar con texto, historial de versiones y crear variante.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdContentCopy, MdRestore } from "react-icons/md";
import ModalFrame from "../../Modal/ModalFrame";
import {
  createRecipeVariant, getDishRecipeSnapshot, getRecipeVersion, getRecipeVersions, previewRecipeReplace, replaceRecipe, restoreRecipeVersion,
} from "../../../api/menuV2";
import { copyTextToClipboard } from "../../../utils/clipboard";
import { capitalize, describeAmount, longDay } from "../menuUtils";
import { recipeToImportText } from "./recipeText";
import { errorMessage, menuKeys } from "./keys";

const versionsKey = (recipeId) => ["menuV2", "recipeVersions", recipeId];

const formatWhen = (value) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));

const changeClass = (line) => (line.startsWith("+ ") ? "is-added" : line.startsWith("− ") ? "is-removed" : "");

export function ChangeList({ lines }) {
  if (!lines?.length) return <p className="mn-help">No hay cambios respecto a la receta actual.</p>;
  return <ul className="mn-change-list">{lines.map((line) => <li key={line} className={changeClass(line)}>{line}</li>)}</ul>;
}

// ---------------------------------------------------------------------------
// Reemplazar con texto
// ---------------------------------------------------------------------------
export function ReplaceRecipeSheet({ homeId, recipe, isOnline, onClose, onDone }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [keepName, setKeepName] = useState(true);
  const [preview, setPreview] = useState(null);

  const previewMutation = useMutation({
    mutationFn: (value) => previewRecipeReplace(recipe.id, value),
    onSuccess: (response, value) => setPreview({ ...response, text: value }),
    onError: (error) => { setPreview(null); toast.error(errorMessage(error)); },
  });
  const replaceMutation = useMutation({
    mutationFn: () => replaceRecipe(recipe.id, { text, keep_name: keepName }),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
      queryClient.invalidateQueries({ queryKey: menuKeys.recipe(recipe.id) });
      queryClient.invalidateQueries({ queryKey: versionsKey(recipe.id) });
      toast.success(response.unchanged ? "No había nada que cambiar" : "Receta actualizada. La versión anterior queda en el historial.");
      onDone?.();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const valid = preview && preview.text === text && !preview.errors?.length;
  const nameChanged = valid && preview.new_name && preview.new_name !== preview.current_name;
  const copy = async () => {
    try { await copyTextToClipboard(recipeToImportText(recipe, recipe.servings)); toast.success("Receta copiada. Pégala en tu IA y pídele el cambio."); }
    catch { toast.error("No se ha podido copiar"); }
  };

  const footer = (
    <div className="mn-sheet-actions">
      <div className="mn-actions-main">
        <button type="button" className="mn-secondary" onClick={onClose} disabled={replaceMutation.isPending}>Cancelar</button>
        {valid
          ? <button type="button" className="mn-primary" onClick={() => replaceMutation.mutate()} disabled={!isOnline || replaceMutation.isPending || (!preview.diff.changed && !nameChanged)}>{replaceMutation.isPending ? "Guardando…" : "Reemplazar receta"}</button>
          : <button type="button" className="mn-primary" onClick={() => previewMutation.mutate(text)} disabled={!isOnline || !text.trim() || previewMutation.isPending}>{previewMutation.isPending ? "Revisando…" : "Ver cambios"}</button>}
      </div>
    </div>
  );

  return (
    <ModalFrame title="Reemplazar con texto" onClose={onClose} busy={replaceMutation.isPending} width="600px" footer={footer}>
      <div className="mn-sheet">
        <ol className="mn-how">
          <li>
            <span>Copia la receta y pide el cambio a tu IA.</span>
            <button type="button" className="mn-secondary" onClick={copy}><MdContentCopy aria-hidden="true" /> Copiar receta</button>
          </li>
          <li><span>Pega aquí su respuesta.</span></li>
        </ol>
        <label className="mn-field">Receta nueva
          <textarea value={text} onChange={(event) => setText(event.target.value)} rows={8} placeholder={"RECETA: …\nRACIONES: …\nINGREDIENTES:\n- …"} disabled={replaceMutation.isPending} />
        </label>

        {preview && preview.text === text && preview.errors?.length > 0 && (
          <div className="mn-offline" role="alert">
            <strong>No se puede usar este texto:</strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{preview.errors.map((error) => <li key={error}>{error}</li>)}</ul>
          </div>
        )}

        {valid && (
          <section className="mn-section">
            <h3>Qué va a cambiar</h3>
            <ChangeList lines={preview.diff.lines.filter((line) => !line.startsWith("Nombre:"))} />
            {preview.kept_sections?.length > 0 && (
              <p className="mn-help">
                <strong>Se mantienen:</strong> {new Intl.ListFormat("es", { type: "conjunction" }).format(preview.kept_sections)}.
              </p>
            )}
            {nameChanged && (
              <div className="mn-choice-group" role="radiogroup" aria-label="Nombre de la receta">
                <span className="mn-label">El texto trae otro nombre</span>
                <label><input type="radio" name="replace-name" checked={keepName} onChange={() => setKeepName(true)} /> Mantener «{preview.current_name}»</label>
                <label><input type="radio" name="replace-name" checked={!keepName} onChange={() => setKeepName(false)} /> Cambiar a «{preview.new_name}»</label>
              </div>
            )}
            {preview.extra_recipes > 0 && <p className="mn-help">El texto traía más recetas; solo se usa la primera.</p>}
            <p className="mn-help">Si te arrepientes, la versión anterior queda en el historial.</p>
          </section>
        )}
      </div>
    </ModalFrame>
  );
}

// Receta guardada (una versión del historial o la copia de un plato), solo lectura.
export function RecipeDataView({ data = {} }) {
  return (
    <>
      <h3 className="mn-version-title">{data.name} · {data.servings} {data.servings === 1 ? "ración" : "raciones"}</h3>
      <section className="mn-section">
        <h3>Ingredientes</h3>
        <div className="mn-ingredients">
          {(data.ingredients || []).map((ingredient, index) => (
            <div className="mn-ingredient" key={`${ingredient.name}-${index}`}>
              <span><b>{ingredient.name}</b></span>
              <strong>{describeAmount(ingredient.quantity, ingredient.unit)}</strong>
            </div>
          ))}
        </div>
      </section>
      {data.utensils?.length > 0 && <section className="mn-section"><h3>Utensilios</h3><p className="mn-help">{data.utensils.join(", ")}</p></section>}
      {data.steps?.length > 0 && (
        <section className="mn-section"><h3>Preparación</h3><ol className="mn-steps">{data.steps.map((step, index) => <li key={index}>{step}</li>)}</ol></section>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Historial de versiones
// ---------------------------------------------------------------------------
function VersionDetail({ versionId, current, isOnline, onBack, onRestored }) {
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const query = useQuery({ queryKey: ["menuV2", "recipeVersion", versionId], queryFn: () => getRecipeVersion(versionId) });
  const version = query.data?.version;
  const restoreMutation = useMutation({
    mutationFn: () => restoreRecipeVersion(versionId),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["menuV2"] });
      queryClient.invalidateQueries({ queryKey: ["menuV2Recipe"] });
      toast.success(response.unchanged ? "Ya era igual que la receta actual" : `Restaurada la versión ${version.number}. La que tenías queda en el historial.`);
      onRestored?.();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  if (!version) return <p className="mn-help">{query.isError ? errorMessage(query.error) : "Cargando versión…"}</p>;
  const data = version.data || {};
  return (
    <div className="mn-sheet">
      <button type="button" className="mn-link" onClick={onBack}>← Todas las versiones</button>
      <div className="mn-version-head">
        <strong>Versión {version.number}{current ? " · la actual" : ""}</strong>
        <span>{formatWhen(version.created_at)}</span>
      </div>
      <RecipeDataView data={data} />
      {!current && (confirm ? (
        <div className="mn-banner">
          <span>La receta volverá a estar como en esta versión. La que tienes ahora no se pierde: queda en el historial.</span>
          <div className="mn-export-actions">
            <button type="button" className="mn-secondary" onClick={() => setConfirm(false)}>Cancelar</button>
            <button type="button" className="mn-primary" onClick={() => restoreMutation.mutate()} disabled={!isOnline || restoreMutation.isPending}>{restoreMutation.isPending ? "Restaurando…" : "Sí, restaurar"}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="mn-primary" onClick={() => setConfirm(true)} disabled={!isOnline}><MdRestore aria-hidden="true" /> Volver a esta versión</button>
      ))}
    </div>
  );
}

export function RecipeHistorySheet({ recipe, isOnline, onClose, initialVersionId = null }) {
  const [selected, setSelected] = useState(initialVersionId ? { id: initialVersionId, is_current: false } : null);
  const query = useQuery({ queryKey: versionsKey(recipe.id), queryFn: () => getRecipeVersions(recipe.id) });
  const versions = query.data?.versions || [];
  const footer = <div className="mn-sheet-actions"><div className="mn-actions-main"><button type="button" className="mn-secondary" onClick={onClose}>Cerrar</button></div></div>;

  return (
    <ModalFrame title={`Historial · ${recipe.name}`} onClose={onClose} width="560px" footer={footer}>
      {selected ? (
        <VersionDetail
          versionId={selected.id}
          current={selected.is_current}
          isOnline={isOnline}
          onBack={() => setSelected(null)}
          onRestored={() => { setSelected(null); query.refetch(); }}
        />
      ) : (
        <div className="mn-sheet">
          {query.isLoading && <p className="mn-help">Cargando historial…</p>}
          {query.isError && <p className="mn-offline">{errorMessage(query.error)}</p>}
          {query.isSuccess && !versions.length && (
            <p className="mn-empty-note">Todavía no hay cambios. Cada vez que cambies esta receta (editándola, reemplazándola con texto o importándola encima) se guardará aquí la versión, y podrás volver a cualquiera.</p>
          )}
          {versions.length > 0 && (
            <>
              <p className="mn-help">Toca una versión para verla o recuperarla.</p>
              <ul className="mn-version-list">
                {versions.map((version) => (
                  <li key={version.id}>
                    <button type="button" onClick={() => setSelected(version)}>
                      <span className="mn-version-row-head">
                        <strong>Versión {version.number}</strong>
                        {version.is_current && <span className="mn-badge is-recipe">Actual</span>}
                        <small>{formatWhen(version.created_at)}{version.created_by?.name ? ` · ${version.created_by.name}` : ""}</small>
                      </span>
                      <span className="mn-version-summary">{version.summary}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </ModalFrame>
  );
}

// ---------------------------------------------------------------------------
// Crear variante
// ---------------------------------------------------------------------------
export function CreateVariantSheet({ homeId, recipe, rootName, isOnline, onClose, onCreated }) {
  const queryClient = useQueryClient();
  const [label, setLabel] = useState("");
  const mutation = useMutation({
    mutationFn: () => createRecipeVariant(recipe.id, label.trim()),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["menuV2", homeId] });
      toast.success("Variante creada. Cambia ahora lo que sea distinto.");
      onCreated?.(response.recipe);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const submit = (event) => {
    event?.preventDefault();
    if (mutation.isPending || !isOnline) return;
    if (!label.trim()) { toast.error("Escribe qué cambia en esta variante"); return; }
    mutation.mutate();
  };
  const footer = (
    <div className="mn-sheet-actions">
      <div className="mn-actions-main">
        <button type="button" className="mn-secondary" onClick={onClose} disabled={mutation.isPending}>Cancelar</button>
        <button type="button" className="mn-primary" onClick={submit} disabled={!isOnline || mutation.isPending || !label.trim()}>{mutation.isPending ? "Creando…" : "Crear y editar"}</button>
      </div>
    </div>
  );
  return (
    <ModalFrame title="Crear una variante" onClose={onClose} busy={mutation.isPending} width="480px" footer={footer}>
      <form className="mn-sheet" onSubmit={submit}>
        <p className="mn-help">Se copia «{recipe.name}» y cambias lo que sea distinto.</p>
        <label className="mn-field">¿Qué cambia?
          <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={40} placeholder="Con ñoquis" autoFocus />
        </label>
        {label.trim() && <p className="mn-help">Se llamará: <strong>{rootName} ({label.trim()})</strong></p>}
      </form>
    </ModalFrame>
  );
}

// ---------------------------------------------------------------------------
// La receta tal como era el día que se cocinó un plato
// ---------------------------------------------------------------------------
export function DishSnapshotSheet({ dishId, onClose, onOpenVersion }) {
  const query = useQuery({ queryKey: ["menuV2", "dishSnapshot", dishId], queryFn: () => getDishRecipeSnapshot(dishId) });
  const data = query.data;
  const footer = (
    <div className="mn-sheet-actions">
      <div className="mn-actions-main">
        {data?.version_id && onOpenVersion && (
          <button type="button" className="mn-secondary" onClick={() => onOpenVersion(data.version_id)}>Ver en el historial</button>
        )}
        <button type="button" className="mn-primary" onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );
  return (
    <ModalFrame title="La receta de ese día" onClose={onClose} width="560px" footer={footer}>
      <div className="mn-sheet">
        {query.isLoading && <p className="mn-help">Cargando…</p>}
        {query.isError && <p className="mn-offline">{errorMessage(query.error)}</p>}
        {data && (
          <>
            <p className="mn-recipe-scope">
              Así era la receta el {longDay(data.dish.date)}{data.version ? ` (versión ${data.version})` : ""}.
              {data.dish.recipe_id ? " Después se cambió; la receta actual es distinta." : " Después se borró del recetario."}
            </p>
            <RecipeDataView data={data.snapshot} />
            {data.snapshot?.snapshot_at && <p className="mn-help">Copia guardada el {capitalize(longDay(String(data.snapshot.snapshot_at).slice(0, 10)))}.</p>}
          </>
        )}
      </div>
    </ModalFrame>
  );
}
