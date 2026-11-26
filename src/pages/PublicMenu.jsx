// Menú compartido por enlace (solo lectura): nombres de los platos, sin personas ni notas.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import { getPublicMenuV2 } from "../api/menuV2";
import { PageSkeleton } from "../components/Skeleton/Skeleton";
import { KIND_BADGES, addDaysIso, capitalize, longDay, shortWeekday, slotsForDay, weekDays, weekRangeLabel, weekStartIso } from "../components/Menu/menuUtils";
import "../components/Menu/MenuV2.css";

export default function PublicMenu() {
  const { token } = useParams();
  const [selected, setSelected] = useState(null);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["publicMenuV2", token],
    queryFn: () => getPublicMenuV2(token),
    refetchInterval: 60000,
    retry: (count, failure) => failure?.status !== 404 && count < 2,
  });

  if (isLoading) {
    return <div className="mn-page"><div className="mn-main"><PageSkeleton /></div></div>;
  }

  if (error || !data) {
    return (
      <div className="mn-page" style={{ alignItems: "center", justifyContent: "center", padding: 20, textAlign: "center", gap: 12 }}>
        <h1 style={{ fontFamily: "Poppins, sans-serif", fontSize: 22, margin: 0 }}>Menú no disponible</h1>
        <p style={{ margin: 0, maxWidth: 420, color: "#475569" }}>{error?.status === 404 ? "Este enlace ya no está disponible. Pide un enlace nuevo." : "No se ha podido cargar. Comprueba tu conexión."}</p>
        {error?.status !== 404 && <button type="button" className="mn-secondary" onClick={() => refetch()} disabled={isFetching}>Volver a cargar</button>}
      </div>
    );
  }

  const date = selected && selected >= data.start && selected <= data.end ? selected : data.today;
  const weekStart = weekStartIso(date);
  const days = weekDays(weekStart);
  const canBack = weekStart > data.start;
  const canForward = addDaysIso(weekStart, 7) <= data.end;
  const mealTypes = data.meal_types.filter((type) => type.active);
  const hiddenTypes = data.meal_types.filter((type) => !type.active).map((type) => ({ ...type, deleted_at: true }));
  const dishes = data.dishes.map((dish, index) => ({ ...dish, id: `${dish.date}-${index}`, position: index }));
  const slots = slotsForDay(mealTypes, hiddenTypes, dishes, date);

  return (
    <div className="mn-page">
      <header className="mn-header">
        <div className="mn-header-inner">
          <div className="mn-topbar">
            <div className="mn-title"><p>{data.home?.name || "NotApp"}</p><h1>Menú</h1></div>
            <span className="mn-public-badge">Solo lectura</span>
          </div>
          <div className="mn-weeknav">
            <button type="button" className="mn-icon is-bordered" onClick={() => setSelected(addDaysIso(date, -7) < data.start ? data.start : addDaysIso(date, -7))} disabled={!canBack} aria-label="Semana anterior"><MdChevronLeft /></button>
            <div className="mn-weeknav-label"><strong>{weekStart === weekStartIso(data.today) ? "Esta semana" : "Semana"}</strong><span>{weekRangeLabel(weekStart)}</span></div>
            <button type="button" className="mn-icon is-bordered" onClick={() => setSelected(addDaysIso(date, 7) > data.end ? data.end : addDaysIso(date, 7))} disabled={!canForward} aria-label="Semana siguiente"><MdChevronRight /></button>
            <button type="button" className="mn-today" onClick={() => setSelected(data.today)} disabled={date === data.today}>Hoy</button>
          </div>
          <div className="mn-strip" role="group" aria-label="Días de la semana">
            {days.map((day) => {
              const has = data.dishes.some((dish) => dish.date === day);
              const outside = day < data.start || day > data.end;
              return (
                <button type="button" key={day} disabled={outside} aria-pressed={day === date} className={`${day === data.today ? "is-today" : ""}${has ? " has-dishes" : ""}`} onClick={() => setSelected(day)} aria-label={`${longDay(day)}${has ? ", con platos" : ", sin planificar"}`}>
                  <span>{shortWeekday(day)}</span><strong>{Number(day.slice(8))}</strong><i aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </header>
      <main className="mn-main">
        <h2 className="mn-day-title">{date === data.today ? `Hoy, ${longDay(date)}` : capitalize(longDay(date))}</h2>
        {slots.map(({ type, dishes: list }) => (
          <section className="mn-slot" key={type.id} aria-label={type.name}>
            <div className="mn-slot-head"><h3>{type.name} {type.default_time && <small>{type.default_time}</small>}</h3></div>
            {list.map((dish) => (
              <div className="mn-dish" key={dish.id}>
                <span className="mn-dish-body">
                  <span className="mn-dish-title">{dish.title}</span>
                  <span className="mn-dish-meta"><span className={`mn-badge ${KIND_BADGES[dish.kind]?.className || ""}`}>{KIND_BADGES[dish.kind]?.label}</span>{dish.time && dish.time !== type.default_time && <span>· {dish.time}</span>}</span>
                </span>
              </div>
            ))}
            {!list.length && <p className="mn-help" style={{ margin: "0 0 4px" }}>Sin planificar</p>}
          </section>
        ))}
        <p className="mn-help" style={{ textAlign: "center" }}>Menú compartido del hogar. Se actualiza solo.</p>
      </main>
    </div>
  );
}
