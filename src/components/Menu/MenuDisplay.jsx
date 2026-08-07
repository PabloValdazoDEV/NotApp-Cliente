import { useEffect, useMemo, useState } from "react";
import { IoArrowBack } from "react-icons/io5";
import {
  MdChevronLeft,
  MdChevronRight,
  MdContentCopy,
  MdFileUpload,
  MdRefresh,
} from "react-icons/md";

const MEAL_LABELS = {
  COMIDA: "Comida",
  CENA: "Cena",
};

const WEEKDAY_LABELS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const dateToLocalIso = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getTodayIso = () => dateToLocalIso(new Date());

const formatDayLabel = (dateIso) => {
  const date = new Date(`${dateIso}T12:00:00`);
  return WEEKDAY_LABELS[date.getDay()];
};

const formatShortDate = (dateIso) => {
  const date = new Date(`${dateIso}T12:00:00`);
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
  }).format(date);
};

const formatLongDate = (dateIso) => {
  const date = new Date(`${dateIso}T12:00:00`);
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(date);
};

const getWeekRangeLabel = (week) => {
  const firstDay = week.days[0]?.date;
  const lastDay = week.days[6]?.date;
  if (!firstDay || !lastDay) return "";

  return `${formatShortDate(firstDay)} - ${formatShortDate(lastDay)}`;
};

const isEmptyMeal = (meal) => !meal?.title && !meal?.notes;

function MealBlock({ meal, type, compact = false }) {
  const empty = isEmptyMeal(meal);
  const titleLineClamp = compact ? 2 : 2;

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-lg border ${
        empty
          ? "border-dashed border-gray-200 bg-gray-50"
          : "border-blue-100 bg-white shadow-sm"
      } ${
        compact
          ? "h-28 min-h-28 p-3 xl:min-h-28"
          : "h-40 min-h-40 p-3 sm:p-4 xl:h-auto xl:min-h-32"
      }`}
    >
      <p className="text-xs font-black uppercase tracking-wide text-blue-600">
        {MEAL_LABELS[type]}
      </p>
      <h3
        className={`mt-2 shrink-0 overflow-hidden break-words font-bold leading-tight text-gray-950 ${
          compact ? "text-base" : "text-xl sm:text-2xl xl:text-3xl"
        }`}
        style={{
          display: "-webkit-box",
          WebkitBoxOrient: "vertical",
          WebkitLineClamp: titleLineClamp,
        }}
      >
        {meal?.title || "Sin datos"}
      </h3>
      {meal?.notes && (
        <p
          className="mt-2 min-h-0 flex-1 overflow-y-auto break-words rounded-md bg-amber-50 px-3 py-2 text-sm font-semibold leading-snug text-amber-800 xl:max-h-24"
        >
          {meal.notes}
        </p>
      )}
    </article>
  );
}

function DayPanel({ day, title, prominent = false }) {
  if (!day) return null;

  return (
    <section
      className="min-h-0 overflow-hidden rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4"
    >
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
          {title}
        </p>
        <h2
          className={`mt-1 capitalize leading-tight text-gray-950 ${
            prominent
              ? "text-2xl font-black sm:text-3xl xl:text-4xl"
              : "text-lg font-bold sm:text-xl"
          }`}
        >
          {formatLongDate(day.date)}
        </h2>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <MealBlock meal={day.meals.COMIDA} type="COMIDA" compact={!prominent} />
        <MealBlock meal={day.meals.CENA} type="CENA" compact={!prominent} />
      </div>
    </section>
  );
}

function WeekStrip({ weeks, selectedDate, onSelectDate }) {
  const selectedWeekIndex = Math.max(
    0,
    weeks.findIndex((week) =>
      week.days?.some((day) => day.date === selectedDate)
    )
  );
  const [activeWeekIndex, setActiveWeekIndex] = useState(selectedWeekIndex);
  const safeActiveWeekIndex = Math.min(activeWeekIndex, weeks.length - 1);
  const activeWeek = weeks[safeActiveWeekIndex];
  const hasMultipleWeeks = weeks.length > 1;

  useEffect(() => {
    setActiveWeekIndex(selectedWeekIndex);
  }, [selectedWeekIndex]);

  const goToPreviousWeek = () => {
    setActiveWeekIndex((currentIndex) => Math.max(0, currentIndex - 1));
  };

  const goToNextWeek = () => {
    setActiveWeekIndex((currentIndex) =>
      Math.min(weeks.length - 1, currentIndex + 1)
    );
  };

  if (!weeks.length) return null;

  return (
    <section className="min-h-0 overflow-hidden rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 px-1">
          <h2 className="text-sm font-black text-gray-900">Próximas 4 semanas</h2>
          <p className="mt-1 text-xs font-bold uppercase tracking-wide text-gray-500">
            {getWeekRangeLabel(activeWeek)}
          </p>
        </div>

        {hasMultipleWeeks && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={goToPreviousWeek}
              disabled={safeActiveWeekIndex === 0}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-40"
              aria-label="Semana anterior"
              title="Semana anterior"
            >
              <MdChevronLeft />
            </button>
            <span className="min-w-10 text-center text-xs font-black text-gray-500">
              {safeActiveWeekIndex + 1}/{weeks.length}
            </span>
            <button
              type="button"
              onClick={goToNextWeek}
              disabled={safeActiveWeekIndex === weeks.length - 1}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-40"
              aria-label="Semana siguiente"
              title="Semana siguiente"
            >
              <MdChevronRight />
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 overflow-hidden">
        <div
          className="flex transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${safeActiveWeekIndex * 100}%)` }}
        >
          {weeks.map((week) => (
            <div key={week.weekStart} className="min-w-full">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                {week.days.map((day) => {
                  const active = day.date === selectedDate;
                  const hasData =
                    !isEmptyMeal(day.meals.COMIDA) ||
                    !isEmptyMeal(day.meals.CENA);

                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => onSelectDate(day.date)}
                      className={`h-14 rounded-lg border px-2 py-2 text-left transition sm:h-16 lg:h-14 xl:h-16 ${
                        active
                          ? "border-blue-500 bg-blue-600 text-white shadow-sm"
                          : hasData
                            ? "border-blue-100 bg-blue-50 text-gray-900 hover:border-blue-300"
                            : "border-gray-200 bg-gray-50 text-gray-500 hover:border-gray-300"
                      }`}
                    >
                      <span className="block truncate text-[11px] font-black uppercase leading-tight">
                        {formatDayLabel(day.date)}
                      </span>
                      <span className="mt-1 block text-xs font-semibold leading-tight">
                        {formatShortDate(day.date)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {hasMultipleWeeks && (
        <div className="mt-3 flex justify-center gap-1.5">
          {weeks.map((week, index) => (
            <button
              key={week.weekStart}
              type="button"
              onClick={() => setActiveWeekIndex(index)}
              className={`h-2 rounded-full transition-all ${
                index === safeActiveWeekIndex
                  ? "w-6 bg-blue-600"
                  : "w-2 bg-gray-300 hover:bg-gray-400"
              }`}
              aria-label={`Ir a la semana ${index + 1}`}
              title={`Semana ${index + 1}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function MenuDisplay({
  homeName,
  weeks = [],
  publicView = false,
  onBack,
  onImport,
  onShare,
  onRefresh,
  refreshing = false,
  shareLoading = false,
  autoResetToToday = false,
}) {
  const allDays = useMemo(
    () => weeks.flatMap((week) => week.days || []),
    [weeks]
  );
  const todayIso = getTodayIso();
  const firstVisibleDate = allDays[0]?.date || todayIso;
  const initialSelectedDate = allDays.some((day) => day.date === todayIso)
    ? todayIso
    : firstVisibleDate;
  const [selectedDate, setSelectedDate] = useState(initialSelectedDate);

  useEffect(() => {
    setSelectedDate(initialSelectedDate);
  }, [initialSelectedDate]);

  useEffect(() => {
    if (!autoResetToToday || selectedDate === initialSelectedDate) return;

    const timeoutId = window.setTimeout(() => {
      setSelectedDate(initialSelectedDate);
    }, 60000);

    return () => window.clearTimeout(timeoutId);
  }, [autoResetToToday, initialSelectedDate, selectedDate]);

  const selectedIndex = allDays.findIndex((day) => day.date === selectedDate);
  const safeSelectedIndex = selectedIndex === -1 ? 0 : selectedIndex;
  const selectedDay = allDays[safeSelectedIndex];
  const nextDay = allDays[safeSelectedIndex + 1] || allDays[1];

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f5f7fb] text-gray-950 lg:h-[100dvh] lg:overflow-hidden">
      <header className="sticky top-0 z-20 shrink-0 border-b border-gray-200 bg-white/95 px-3 py-2 shadow-sm backdrop-blur sm:px-4">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-sm hover:bg-gray-50"
                aria-label="Volver"
                title="Volver"
              >
                <IoArrowBack />
              </button>
            )}
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-wide text-blue-600">
                Menú semanal
              </p>
              <h1 className="truncate text-xl font-black leading-tight text-gray-950 sm:text-2xl">
                {homeName || "NotApp"}
              </h1>
            </div>
          </div>
          {!publicView && (
            <div className="grid grid-cols-3 gap-2 sm:flex sm:justify-end">
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className="flex h-10 items-center justify-center gap-1 rounded-lg border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-60"
              >
                <MdRefresh /> Actualizar
              </button>
              <button
                type="button"
                onClick={onShare}
                disabled={shareLoading}
                className="flex h-10 items-center justify-center gap-1 rounded-lg border border-blue-100 bg-blue-50 px-3 text-xs font-bold text-blue-700 shadow-sm hover:bg-blue-100 disabled:opacity-60"
              >
                <MdContentCopy /> {shareLoading ? "Preparando" : "Enlace"}
              </button>
              <button
                type="button"
                data-tour="menu-import"
                onClick={onImport}
                className="flex h-10 items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                <MdFileUpload /> Importar
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 items-start gap-3 p-3 sm:p-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(260px,300px)] lg:overflow-hidden xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className="flex min-h-0 flex-col gap-3 overflow-hidden">
          <DayPanel day={selectedDay} title="Día seleccionado" prominent />
          <DayPanel day={nextDay} title="Siguiente día" />
        </div>
        <WeekStrip
          weeks={weeks}
          selectedDate={selectedDay?.date}
          onSelectDate={setSelectedDate}
        />
      </main>
    </div>
  );
}
