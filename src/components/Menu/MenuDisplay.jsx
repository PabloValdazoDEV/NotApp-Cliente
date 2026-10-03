import { useEffect, useMemo, useRef, useState } from "react";
import { IoArrowBack } from "react-icons/io5";
import { MdChevronLeft, MdChevronRight, MdContentCopy, MdFileUpload, MdRefresh } from "react-icons/md";
import "./Menu.css";
import { getMadridTodayIso } from "../../utils/menuText";

const mealLabels = { COMIDA: "Comida", CENA: "Cena" };
const formatDate = (date, options) => new Intl.DateTimeFormat("es-ES", options).format(new Date(`${date}T12:00:00`));
const shortDate = (date) => formatDate(date, { day: "numeric", month: "short" });
const emptyMeal = (meal) => !meal?.title && !meal?.notes;
const weekRange = (week) => week?.days?.length ? `${shortDate(week.days[0].date)} – ${shortDate(week.days.at(-1).date)}` : "";

function MealBlock({ meal, type }) {
  return <div className={`ux-menu-meal ${emptyMeal(meal) ? "is-empty" : ""}`}><p className="ux-menu-meal-label">{mealLabels[type]}</p><h3>{meal?.title || "Sin planificar"}</h3>{meal?.notes && <p className="ux-menu-meal-notes">{meal.notes}</p>}</div>;
}

function DayPanel({ day, title, next = false }) {
  if (!day) return null;
  return <section className={`ux-menu-day ${next ? "is-next" : ""}`}><p className="ux-menu-eyebrow">{title}</p><h2>{formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}</h2><MealBlock meal={day.meals?.COMIDA} type="COMIDA" /><MealBlock meal={day.meals?.CENA} type="CENA" /></section>;
}

function WeekStrip({ weeks, visibleWeekIndex, onChangeWeek, selectedDate, onSelectDate, onToday }) {
  const safeIndex = Math.max(0, Math.min(visibleWeekIndex, weeks.length - 1));
  const week = weeks[safeIndex];
  if (!week) return null;
  return (
    <section className="ux-menu-calendar" aria-label="Calendario del menú">
      <div className="ux-menu-week-heading"><div className="ux-menu-week-nav"><button type="button" onClick={() => onChangeWeek(safeIndex - 1)} disabled={safeIndex === 0} aria-label="Semana anterior"><MdChevronLeft /></button><div><strong>Semana {safeIndex + 1} de {weeks.length}</strong><span>{weekRange(week)}</span></div><button type="button" onClick={() => onChangeWeek(safeIndex + 1)} disabled={safeIndex === weeks.length - 1} aria-label="Semana siguiente"><MdChevronRight /></button></div><button type="button" className="ux-menu-today" onClick={onToday}>Hoy</button></div>
      {weeks.length > 1 && <div className="ux-menu-week-jumps">{weeks.map((item, index) => <button key={item.weekStart} type="button" aria-label={`Ir a la semana ${index + 1}`} aria-pressed={index === safeIndex} onClick={() => onChangeWeek(index)}><b>{index + 1}</b><span>{shortDate(item.days?.[0]?.date || item.weekStart)}</span></button>)}</div>}
      <div className="ux-menu-days">{week.days.map((day) => {
        const hasData = !emptyMeal(day.meals?.COMIDA) || !emptyMeal(day.meals?.CENA);
        return <button type="button" key={day.date} className={hasData ? "has-data" : ""} aria-pressed={day.date === selectedDate} aria-label={`${formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}${hasData ? ", con menú" : ", sin planificar"}`} onClick={() => onSelectDate(day.date)}><span>{formatDate(day.date, { weekday: "short" })}</span><strong>{formatDate(day.date, { day: "numeric" })}</strong><i aria-hidden="true" /></button>;
      })}</div>
      <p className="ux-menu-calendar-legend"><i aria-hidden="true" /> Día con platos o notas</p>
    </section>
  );
}

export default function MenuDisplay({ homeName, weeks = [], publicView = false, onBack, onImport, onShare, onRefresh, refreshing = false, shareLoading = false, autoResetToToday = false, isOnline = true, focusDate, focusRevision }) {
  const days = useMemo(() => weeks.flatMap((week) => week.days || []), [weeks]);
  const today = getMadridTodayIso();
  const initialDate = days.some((day) => day.date === today) ? today : days[0]?.date || today;
  const initialWeekIndex = Math.max(0, weeks.findIndex((week) => week.days?.some((day) => day.date === initialDate)));
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [visibleWeekIndex, setVisibleWeekIndex] = useState(initialWeekIndex);
  const appliedFocusRevision = useRef(null);

  useEffect(() => { setSelectedDate(initialDate); setVisibleWeekIndex(initialWeekIndex); }, [initialDate, initialWeekIndex]);
  useEffect(() => {
    const revision = focusRevision ?? focusDate;
    if (!focusDate || appliedFocusRevision.current === revision || !days.some((day) => day.date === focusDate)) return;
    appliedFocusRevision.current = revision;
    setSelectedDate(focusDate);
    setVisibleWeekIndex(Math.max(0, weeks.findIndex((week) => week.days?.some((day) => day.date === focusDate))));
  }, [focusDate, focusRevision, days, weeks]);
  useEffect(() => {
    if (!autoResetToToday || (selectedDate === initialDate && visibleWeekIndex === initialWeekIndex)) return;
    const timer = window.setTimeout(() => { setSelectedDate(initialDate); setVisibleWeekIndex(initialWeekIndex); }, 60000);
    return () => window.clearTimeout(timer);
  }, [autoResetToToday, selectedDate, visibleWeekIndex, initialDate, initialWeekIndex]);

  const selectedIndex = Math.max(0, days.findIndex((day) => day.date === selectedDate));
  const selectedDay = days[selectedIndex];
  const nextDay = days[selectedIndex + 1];
  const hasAnyMeals = days.some((day) => !emptyMeal(day.meals?.COMIDA) || !emptyMeal(day.meals?.CENA));
  const goToday = () => { setSelectedDate(initialDate); setVisibleWeekIndex(initialWeekIndex); };

  return (
    <div className="ux-menu-page">
      <header className="ux-menu-header"><div className="ux-menu-heading"><div className="ux-menu-title">{onBack && <button type="button" className="ux-menu-icon-button" onClick={onBack} aria-label="Volver al hogar"><IoArrowBack /></button>}<div><p className="ux-menu-eyebrow">{homeName || "NotApp"}</p><h1>Menú semanal</h1></div></div>{publicView ? <span className="ux-menu-readonly">Solo lectura</span> : <div className="ux-menu-actions"><button type="button" className="ux-menu-icon-button" onClick={onRefresh} disabled={refreshing || !isOnline} aria-label="Actualizar menú" title="Actualizar menú"><MdRefresh className={refreshing ? "is-refreshing" : ""} /></button><button type="button" className="ux-menu-icon-button" onClick={onShare} disabled={shareLoading || !isOnline} aria-label="Compartir menú" title="Compartir menú"><MdContentCopy /></button><button type="button" className="ux-menu-import-button" data-tour="menu-import" onClick={onImport} disabled={!isOnline}><MdFileUpload aria-hidden="true" /> Importar</button></div>}</div></header>
      <main className="ux-menu-main">
        <WeekStrip weeks={weeks} visibleWeekIndex={visibleWeekIndex} onChangeWeek={setVisibleWeekIndex} selectedDate={selectedDay?.date} onSelectDate={setSelectedDate} onToday={goToday} />
        {!hasAnyMeals && <p className="ux-menu-empty">Todavía no hay platos planificados.{!publicView && " Puedes importar una semana completa o un solo día."}</p>}
        <div className="ux-menu-day-grid"><DayPanel day={selectedDay} title={selectedDay?.date === today ? "Hoy" : "Día seleccionado"} /><DayPanel day={nextDay} title="Siguiente día" next /></div>
        {!days.length && <p className="ux-menu-empty">No hay días disponibles. Actualiza el menú para volver a cargarlo.</p>}
        <p className="ux-menu-footer">{publicView ? "Menú compartido del hogar. Se actualiza automáticamente." : !isOnline ? "Sin conexión. Actualiza el menú cuando recuperes internet." : "Planifica una semana completa o cambia un solo día."}</p>
      </main>
    </div>
  );
}
