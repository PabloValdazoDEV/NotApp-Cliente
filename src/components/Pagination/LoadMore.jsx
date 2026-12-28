import { useEffect, useRef } from "react";

// Carga más resultados al llegar al final de la lista. El botón queda por si el
// navegador no avisa del scroll (o para quien navega con teclado).
export default function LoadMore({ hasMore, loading, onMore, auto = true, label = "Ver más" }) {
  const sentinel = useRef(null);
  const onMoreRef = useRef(onMore);
  onMoreRef.current = onMore;

  useEffect(() => {
    if (!auto || !hasMore || loading || !sentinel.current || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onMoreRef.current?.();
    }, { rootMargin: "320px 0px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [auto, hasMore, loading]);

  if (!hasMore) return null;

  return (
    <div ref={sentinel} className="rd-load-more">
      {loading ? <span className="rd-load-more-spin" role="status">Cargando…</span> : <button type="button" className="rd-btn gray" onClick={() => onMore?.()}>{label}</button>}
    </div>
  );
}

