import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { IoMdClose } from "react-icons/io";
import { MdContentCopy, MdVisibility } from "react-icons/md";
import { importMenu, previewMenuImport } from "../../api/menu";
import { copyTextToClipboard } from "../../utils/clipboard";

const MEAL_LABELS = {
  COMIDA: "Comida",
  CENA: "Cena",
};

const dateToLocalIso = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getCurrentWeekStartIso = () => {
  const date = new Date();
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return dateToLocalIso(date);
};

const buildMenuPrompt = (homeName) => {
  const currentWeekStart = getCurrentWeekStartIso();

  return [
    `Quiero crear un menú semanal para ${homeName || "mi hogar"} en NotApp.`,
    "",
    "Respóndeme solo con un bloque de texto para copiar y pegar en NotApp.",
    "No añadas explicaciones antes ni después.",
    "",
    "Formato para reemplazar una semana completa:",
    "```text",
    `SEMANA: ${currentWeekStart}`,
    "",
    "LUNES",
    "COMIDA: Nombre del plato",
    "NOTAS COMIDA: Nota opcional",
    "CENA: Nombre del plato",
    "NOTAS CENA: Nota opcional",
    "",
    "MARTES",
    "COMIDA:",
    "NOTAS COMIDA:",
    "CENA:",
    "NOTAS CENA:",
    "",
    "MIERCOLES",
    "COMIDA:",
    "NOTAS COMIDA:",
    "CENA:",
    "NOTAS CENA:",
    "",
    "JUEVES",
    "COMIDA:",
    "NOTAS COMIDA:",
    "CENA:",
    "NOTAS CENA:",
    "",
    "VIERNES",
    "COMIDA:",
    "NOTAS COMIDA:",
    "CENA:",
    "NOTAS CENA:",
    "",
    "SABADO",
    "COMIDA:",
    "NOTAS COMIDA:",
    "CENA:",
    "NOTAS CENA:",
    "",
    "DOMINGO",
    "COMIDA:",
    "NOTAS COMIDA:",
    "CENA:",
    "NOTAS CENA:",
    "```",
    "",
    "Reglas:",
    "- Usa SEMANA: YYYY-MM-DD para una semana completa.",
    "- Usa DIA: YYYY-MM-DD si quiero reemplazar solo un día.",
    "- No escribas más de una semana cada vez.",
    "- Si no hay plato, deja el campo vacío o escribe No hay datos.",
    "- Solo usa COMIDA, NOTAS COMIDA, CENA y NOTAS CENA.",
  ].join("\n");
};

const formatDate = (dateIso) =>
  new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date(`${dateIso}T12:00:00`));

function PreviewDay({ day }) {
  return (
    <article className="rounded-lg border border-gray-200 bg-white p-3">
      <h3 className="capitalize text-sm font-black text-gray-950">
        {formatDate(day.date)}
      </h3>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {["COMIDA", "CENA"].map((type) => {
          const meal = day.meals[type];
          return (
            <div key={type} className="rounded-md bg-gray-50 p-2">
              <p className="text-xs font-black uppercase text-blue-600">
                {MEAL_LABELS[type]}
              </p>
              <p className="mt-1 break-words text-sm font-bold text-gray-900">
                {meal.title || "Sin datos"}
              </p>
              {meal.notes && (
                <p className="mt-1 break-words text-xs font-semibold text-amber-700">
                  {meal.notes}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default function ModalImportMenu({
  homeId,
  homeName,
  onClose,
  onImported,
}) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const prompt = useMemo(() => buildMenuPrompt(homeName), [homeName]);

  const previewMutation = useMutation({
    mutationFn: previewMenuImport,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        setPreview(null);
        return;
      }

      setPreview(response.parsedMenu);
    },
  });

  const importMutation = useMutation({
    mutationFn: importMenu,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      toast.success(response.message || "Menú importado correctamente");
      onImported?.();
      onClose?.();
    },
  });

  const onCopyPrompt = async () => {
    try {
      await copyTextToClipboard(prompt);
      toast.success("Prompt copiado para ChatGPT");
    } catch {
      toast.error("No se ha podido copiar");
    }
  };

  const onPreview = () => {
    if (!text.trim()) {
      toast.error("Pega un menú antes de previsualizar");
      return;
    }

    previewMutation.mutate({
      home_id: homeId,
      text,
    });
  };

  const onImport = () => {
    if (!preview) {
      toast.error("Previsualiza el menú antes de guardar");
      return;
    }

    importMutation.mutate({
      home_id: homeId,
      text,
    });
  };

  const modeLabel =
    preview?.mode === "week"
      ? `Reemplaza la semana del ${preview.weekStart}`
      : preview?.mode === "day"
        ? `Reemplaza solo el día ${preview.affectedDays?.[0]}`
        : "";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-3 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-4 py-4">
          <div>
            <h2 className="text-xl font-black text-gray-950">Importar menú</h2>
            <p className="mt-1 text-sm text-gray-500">
              Una semana completa o un solo día.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
            aria-label="Cerrar"
            title="Cerrar"
          >
            <IoMdClose size={24} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <button
            type="button"
            onClick={onCopyPrompt}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700 hover:bg-blue-100"
          >
            <MdContentCopy /> Copiar estructura para ChatGPT
          </button>

          <textarea
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setPreview(null);
            }}
            className="mt-4 min-h-60 w-full resize-y rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            placeholder={"SEMANA: 2026-08-10\n\nLUNES\nCOMIDA: Arroz con pollo\nNOTAS COMIDA:\nCENA: Tortilla francesa\nNOTAS CENA:"}
          />

          {preview && (
            <section className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="text-sm font-black text-blue-900">
                  Previsualización
                </h3>
                <p className="text-xs font-bold text-blue-700">{modeLabel}</p>
              </div>
              <div className="mt-3 grid gap-2">
                {preview.days.map((day) => (
                  <PreviewDay key={day.date} day={day} />
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="grid shrink-0 gap-2 border-t border-gray-100 px-4 py-4 sm:grid-cols-[1fr_auto_auto]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onPreview}
            disabled={previewMutation.isPending || !text.trim()}
            className="flex items-center justify-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
          >
            <MdVisibility /> Previsualizar
          </button>
          <button
            type="button"
            onClick={onImport}
            disabled={!preview || importMutation.isPending}
            className="rounded-lg bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            Guardar reemplazo
          </button>
        </div>
      </div>
    </div>
  );
}
