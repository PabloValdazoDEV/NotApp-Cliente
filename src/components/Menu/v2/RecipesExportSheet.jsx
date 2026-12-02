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
import { Switch } from "./shared";

const fileName = (homeName) =>
  `recetas-${String(homeName || "notapp").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "notapp"}.txt`;

export default function RecipesExportSheet({ homeId, mealTypes, householdSize, onClose, onOpenMenuImport }) {
  const [withNewRecipes, setWithNewRecipes] = useState(true);
  const [fallback, setFallback] = useState(null);
  const query = useQuery({ queryKey: ["menuV2", homeId, "recipesExport"], queryFn: () => exportRecipes(homeId), staleTime: 0 });
  const recipes = useMemo(() => query.data?.recipes || [], [query.data]);

  const menuPrompt = useMemo(
    () => buildMenuPrompt({ mealTypes, householdSize: Math.max(1, householdSize), withRecipes: withNewRecipes, fullRecipes: recipes }),
    [mealTypes, householdSize, withNewRecipes, recipes],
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
              <h3>Que una IA haga el menú de la semana</h3>
              <p className="mn-help">
                Copia tus {recipes.length} {recipes.length === 1 ? "receta" : "recetas"} con las instrucciones. Pégalo en ChatGPT (u otra IA),
                dile qué quieres para la semana y pega su respuesta en <strong>Semana → Importar menú</strong>: se reparte sola en los días.
              </p>
              <div className="mn-stepper-row">
                <span>Que también proponga platos nuevos<small>Con su receta, para guardarla al importar</small></span>
                <Switch checked={withNewRecipes} onChange={setWithNewRecipes} label="Que también proponga platos nuevos" />
              </div>
              <div className="mn-export-actions">
                <button type="button" className="mn-primary" onClick={() => copy(menuPrompt, "Copiado. Pégalo en ChatGPT y añade lo que quieres para la semana.")}>
                  <MdContentCopy aria-hidden="true" /> Copiar para la IA
                </button>
                {onOpenMenuImport && <button type="button" className="mn-secondary" onClick={onOpenMenuImport}>Ya tengo la respuesta: importar menú</button>}
              </div>
            </section>

            <section className="mn-export-card">
              <h3>Solo las recetas</h3>
              <p className="mn-help">Todas tus recetas en texto, en el mismo formato que «Importar». Sirve como copia o para pasarlas a otro hogar.</p>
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
