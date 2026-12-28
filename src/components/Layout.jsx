import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import OnboardingTour from "./Onboarding/OnboardingTour";
import OfflineBanner from "./OfflineBanner";
import useScrollChrome from "../hooks/useScrollChrome";

export default function Layout() {
  const { tabsHidden, compactTitle } = useScrollChrome();

  // useEffect(() => {
  //   const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

  //   const updateTheme = () => {
  //     if (mediaQuery.matches) {
  //       document.documentElement.classList.add("dark");
  //     } else {
  //       document.documentElement.classList.remove("dark");
  //     }
  //   };

  //   updateTheme();

  //   mediaQuery.addEventListener("change", updateTheme);

  //   return () => mediaQuery.removeEventListener("change", updateTheme);
  // }, []);

  return (
    <div className={`ux-app-shell${tabsHidden ? " rd-tabs-hidden" : ""}`}>
      <div className={`rd-compact-title${compactTitle ? " is-visible" : ""}`} aria-hidden="true"><span>{compactTitle}</span></div>
      <OnboardingTour />
      <Navbar />
      <OfflineBanner />
      <main id="main-content" className="ux-app-main" tabIndex={-1}>
          {/* {window.location.pathname !== "/" && (
            <Link
              onClick={() => {
                navigate(-1);
              }}
              className=" no-underline text-[color:var(--color-text)] inline-flex mb-4 hover:scale-105"
            >
              <IoArrowBack className="text-2xl mr-1" /> Atras
            </Link>
          )} */}
          <Outlet />
        </main>
    </div>
  );
}
