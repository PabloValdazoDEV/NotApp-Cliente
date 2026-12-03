// Exportar todas las recetas: para que una IA haga el menú de la semana o como copia.
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdContentCopy, MdFileDownload } from "react-icons/md";
import ModalFrame from "../../Modal/ModalFrame";
import { exportRecipes } from "../../../api/menuV2";
import { copyTextToClipboard } from "../../../utils/clipboard";
import { buildMenuPrompt, recipesToImportText } from "./recipeText";
import { errorMessage } from "./keys";
import { plural } from "../menuUtils";
import { Switch } from "./shared";
import { PreferencesEditor } from "./PreferencesEditor";
import { RECENT_DAYS, useRecentDishes } from "./recentDishes";

const fileName = (homeName) =>
  `recetas-${String(homeName || "notapp").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "notapp"}.txt`;

export default function RecipesExportSheet({ homeId, mealTypes, householdSize, preferences = "", isOnline, onClose, onOpenMenuImport }) {
  const [withNewRecipes, setWithNewRecipes] = useState(true);
  const [fallback, setFallback] = useState(null);
  const query = useQuery({ queryKey: ["menuV2", homeId, "recipesExport"], queryFn: () => exportRecipes(homeId), staleTime: 0 });
  const recipes = useMemo(() => query.data?.recipes || [], [query.data]);

  const recentQuery = useRecentDishes(homeId);
  const recentDishes = useMemo(() => recentQuery.data?.dishes || [], [recentQuery.data]);
  const menuPrompt = useMemo(
    () => buildMenuPrompt({ mealTypes, householdSize: Math.max(1, householdSize), withRecipes: withNewRecipes, fullRecipes: recipes, preferences, recentDishes }),
    [mealTypes, householdSize, withNewRecipes, recipes, preferences, recentDishes],
  );
  const recipesText = useMemo(() => recipesToImportText(recipes), [recipes]);

  const copy = async (text, message) => {
    try { await copyTextToClipboard(text); toast.success(message); setFallback(null); }
    catch { setFallback(text); toast.error("No se ha podido copiar. Selecciona el texto de abajo."); }
  };
  const download = () => {
    const blob = new Blob([recipesText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName(query.data?.home?.name);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const ready = query.isSuccess && recipes.length > 0;
  const footer = (
    <div className="mn-sheet-actions">
      <div className="mn-actions-main">
        <button type="button" className="mn-secondary" onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );

  return (
    <ModalFrame title="Exportar recetas" onClose={onClose} width="560px" footer={footer}>
      <div className="mn-sheet">
        {query.isLoading && <p className="mn-help">Preparando tus recetas…</p>}
        {query.isError && <p className="mn-offline">{errorMessage(query.error, "No se han podido cargar las recetas.")}</p>}
        {query.isSuccess && !recipes.length && <p className="mn-empty-note">Todavía no hay recetas que exportar.</p>}

        {ready && (
          <>
            <section className="mn-export-card">
              <h3>Menú de la semana con IA</h3>
              <p className="mn-help">Copia, pega en tu IA e importa su respuesta.</p>
              <div className="mn-stepper-row">
                <span>Pedir las recetas de platos nuevos</span>
                <Switch checked={withNewRecipes} onChange={setWithNewRecipes} label="Pedir las recetas de platos nuevos" />
              </div>
              <p className="mn-help">
                Incluye: {[
                  plural(recipes.length, "receta", "recetas"),
                  preferences.trim() && "preferencias",
                  recentDishes.length > 0 && `lo comido en ${RECENT_DAYS} días`,
                ].filter(Boolean).join(" · ")}
              </p>
              <details className="mn-ai-extra">
                <summary>Preferencias para la IA (sin picante, pescado…)</summary>
                <PreferencesEditor homeId={homeId} value={preferences} isOnline={isOnline} compact />
              </details>
              <div className="mn-export-actions">
                <button type="button" className="mn-primary" onClick={() => copy(menuPrompt, "Copiado. Pégalo en tu IA y añade lo que quieres para la semana.")}>
                  <MdContentCopy aria-hidden="true" /> Copiar para la IA
                </button>
                {onOpenMenuImport && <button type="button" className="mn-secondary" onClick={onOpenMenuImport}>Importar respuesta</button>}
              </div>
            </section>

            <section className="mn-export-card">
              <h3>Solo las recetas</h3>
              <p className="mn-help">Como copia o para pasarlas a otro hogar.</p>
              <div className="mn-export-actions">
                <button type="button" className="mn-secondary" onClick={() => copy(recipesText, "Recetas copiadas")}><MdContentCopy aria-hidden="true" /> Copiar</button>
                <button type="button" className="mn-secondary" onClick={download}><MdFileDownload aria-hidden="true" /> Descargar .txt</button>
              </div>
            </section>

            {fallback && (
              <label className="mn-field">Selecciona y copia este texto
                <textarea readOnly value={fallback} rows={8} onFocus={(event) => event.target.select()} />
              </label>
            )}
          </>
        )}
      </div>
    </ModalFrame>
  );
}
