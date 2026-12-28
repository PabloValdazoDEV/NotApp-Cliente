import { useEffect, useState } from "react";
import { useLocation } from "react-router";

// Como en iPhone: la barra de pestañas se esconde al bajar y vuelve al subir,
// y cuando el título grande sale de la pantalla aparece en una barra fina arriba.
export default function useScrollChrome() {
  const location = useLocation();
  const [tabsHidden, setTabsHidden] = useState(false);
  const [compactTitle, setCompactTitle] = useState("");

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
      const touring = document.documentElement.dataset.tour === "on";
      if (touring || y < 60 || y < lastY - 6 || nearBottom) setTabsHidden(false);
      else if (y > lastY + 6) setTabsHidden(true);
      lastY = y;
      const title = document.querySelector("#main-content .rd-large, #main-content .rd-title-input");
      const rect = title?.getBoundingClientRect();
      setCompactTitle(rect && rect.bottom < 12 ? (title.value ?? title.textContent ?? "").trim() : "");
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, [location.pathname, location.search]);

  // Al cambiar de pantalla, todo vuelve a verse.
  useEffect(() => { setTabsHidden(false); setCompactTitle(""); }, [location.pathname, location.search]);

  return { tabsHidden, compactTitle };
}
