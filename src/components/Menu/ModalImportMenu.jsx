import { useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MdContentCopy, MdVisibility } from "react-icons/md";
import { importMenu, previewMenuImport } from "../../api/menu";
import { copyTextToClipboard } from "../../utils/clipboard";
import ModalFrame from "../Modal/ModalFrame";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import "./Menu.css";
import { buildMenuPrompt, buildMenuSample, getMadridTodayIso, getMenuWeekStartIso, getMenuWeekStarts, readMenuPeriod, setMenuPeriod } from "../../utils/menuText";

const MEAL_LABELS = {
  COMIDA: "Comida",
  CENA: "Cena",
};

const formatDate = (dateIso) =>
  new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date(`${dateIso}T12:00:00`));

function PreviewDay({ day }) {
  return <article className="ux-menu-preview-day"><h4>{formatDate(day.date)}</h4><div className="ux-menu-preview-meals">{["COMIDA", "CENA"].map((type) => { const meal = day.meals?.[type]; return <div key={type}><b>{MEAL_LABELS[type]}</b><p>{meal?.title || "Sin planificar"}</p>{meal?.notes && <small>{meal.notes}</small>}</div>; })}</div></article>;
}

export default function ModalImportMenu({ homeId, homeName, weeks = [], onClose, onImported }) {
  const isOnline = useOnlineStatus();
  const weekStarts = useMemo(() => getMenuWeekStarts(weeks), [weeks]);
  const firstDate = weekStarts[0];
  const lastDate = weeks.flatMap((week) => week.days || []).at(-1)?.date || new Date(new Date(`${firstDate}T12:00:00Z`).getTime() + 27 * 86400000).toISOString().slice(0, 10);
  const [mode, setMode] = useState("week");
  const [weekDate, setWeekDate] = useState(firstDate);
  const [dayDate, setDayDate] = useState(() => getMadridTodayIso());
  const targetDate = mode === "week" ? weekDate : dayDate;
  const [text, setText] = useState("");
  const textRef = useRef("");
  const [preview, setPreview] = useState(null);
  const [showPromptFallback, setShowPromptFallback] = useState(false);
  const prompt = useMemo(() => buildMenuPrompt(homeName, mode, targetDate), [homeName, mode, targetDate]);
  const validPreview = preview?.text === text && preview?.homeId === homeId && preview?.mode === mode && preview?.date === targetDate ? preview.parsed : null;
  const updateText = (value) => {
    textRef.current = value;
    setText(value);
    setPreview(null);
    const period = readMenuPeriod(value);
    if (period) { setMode(period.mode); if (period.mode === "week") setWeekDate(period.date); else setDayDate(period.date); }
  };
  const changePeriod = (nextMode, date) => {
    setMode(nextMode);
    if (nextMode === "week") setWeekDate(date); else setDayDate(date);
    updateText(setMenuPeriod(textRef.current, nextMode, date));
  };

  const previewMutation = useMutation({
    mutationFn: previewMenuImport,
    onSuccess: (response, variables) => {
      if (variables.text !== textRef.current || variables.home_id !== homeId) return;
      if (response?.success === false) { toast.error(response.message); setPreview(null); return; }
      const parsed = response.parsedMenu;
      const date = parsed.mode === "week" ? parsed.weekStart : parsed.affectedDays?.[0];
      setMode(parsed.mode);
      if (parsed.mode === "week") setWeekDate(date); else setDayDate(date);
      setPreview({ parsed, text: variables.text, homeId: variables.home_id, mode: parsed.mode, date });
    },
    onError: () => toast.error("No se ha podido previsualizar el menú. El texto se conserva."),
  });
  const importMutation = useMutation({
    mutationFn: importMenu,
    onSuccess: (response) => {
      if (response?.success === false) { toast.error(response.message); return; }
      toast.success(response.message || "Menú importado correctamente");
      onImported?.(response);
      onClose?.();
    },
    onError: () => toast.error("No se ha podido guardar el menú. Inténtalo de nuevo."),
  });
  const requireOnline = () => {
    if (isOnline && navigator.onLine) return true;
    toast.error("Importar el menú necesita conexión a internet");
    return false;
  };
  const onCopyPrompt = async () => {
    try { await copyTextToClipboard(prompt); toast.success("Estructura copiada para ChatGPT"); }
    catch { setShowPromptFallback(true); toast.error("Selecciona la estructura para copiarla"); }
  };
  const onPreview = () => {
    if (!requireOnline()) return;
    if (!text.trim()) { toast.error("Pega un menú antes de previsualizar"); return; }
    if (!getMenuWeekStartIso(targetDate) || targetDate < firstDate || targetDate > lastDate) { toast.error("Elige una fecha dentro de las próximas cuatro semanas"); return; }
    previewMutation.mutate({ home_id: homeId, text });
  };
  const onImport = () => {
    if (!requireOnline()) return;
    if (!validPreview || preview.text !== textRef.current) { toast.error("Previsualiza el texto actual antes de guardar"); return; }
    importMutation.mutate({ home_id: homeId, text: preview.text });
  };
  const modeLabel = validPreview?.mode === "week" ? `Reemplaza la semana del ${validPreview.weekStart}` : validPreview?.mode === "day" ? `Reemplaza solo el día ${validPreview.affectedDays?.[0]}` : "";
  const footer = <div className="ux-menu-dialog-actions"><button type="button" onClick={onClose} disabled={importMutation.isPending}>Cancelar</button><button type="button" onClick={onPreview} disabled={previewMutation.isPending || importMutation.isPending || !text.trim() || !isOnline}><MdVisibility aria-hidden="true" /> {previewMutation.isPending ? "Revisando…" : "Previsualizar"}</button><button type="button" className="is-primary" onClick={onImport} disabled={!validPreview || importMutation.isPending || !isOnline}>{importMutation.isPending ? "Guardando…" : "Guardar menú"}</button></div>;

  return <ModalFrame title="Importar menú" onClose={onClose} className="ux-menu-import" width="740px" footer={footer} busy={importMutation.isPending}>
    <div className="ux-menu-import-period"><label>Qué vas a reemplazar<select id="ux-menu-mode" value={mode} disabled={importMutation.isPending} onChange={(event) => changePeriod(event.target.value, event.target.value === "week" ? weekDate : dayDate)}><option value="week">Una semana completa</option><option value="day">Un solo día</option></select></label>{mode === "week" ? <label>Semana<select id="ux-menu-week" value={weekDate} disabled={importMutation.isPending} onChange={(event) => changePeriod("week", event.target.value)}>{weekStarts.map((date) => <option value={date} key={date}>{new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(new Date(`${date}T12:00:00`))}</option>)}</select></label> : <label>Día<input id="ux-menu-date" type="date" min={firstDate} max={lastDate} value={dayDate} disabled={importMutation.isPending} onChange={(event) => changePeriod("day", event.target.value)} /></label>}</div>
    <div className="ux-menu-import-tools"><button type="button" className="ux-menu-example" disabled={importMutation.isPending || !targetDate} onClick={() => updateText(buildMenuSample(mode, targetDate, true))}>Usar un ejemplo</button><button type="button" className="ux-menu-import-copy" onClick={onCopyPrompt}><MdContentCopy aria-hidden="true" /> Copiar estructura para ChatGPT</button></div>
    {showPromptFallback && <div className="ux-menu-prompt-fallback"><p>Selecciona y copia esta estructura. Tu menú pegado se conserva debajo.</p><textarea aria-label="Estructura para copiar" readOnly value={prompt} onFocus={(event) => event.target.select()} /></div>}
    <label htmlFor="ux-menu-text">Pega una semana completa o un solo día</label>
    <textarea id="ux-menu-text" value={text} disabled={importMutation.isPending} onChange={(event) => updateText(event.target.value)} placeholder={buildMenuSample(mode, targetDate)} />
    {validPreview && <section className="ux-menu-import-preview"><h3>Previsualización</h3><p>{modeLabel}. Los platos anteriores de ese periodo se sustituirán.</p>{validPreview.days.map((day) => <PreviewDay day={day} key={day.date} />)}</section>}
  </ModalFrame>;
}
