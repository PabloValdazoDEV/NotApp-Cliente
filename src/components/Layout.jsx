import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import OnboardingTour from "./Onboarding/OnboardingTour";
import OfflineBanner from "./OfflineBanner";

export default function Layout() {
  const location = useLocation();
  const isFullscreenMenu = /^\/hogar\/[^/]+\/menu\/?$/.test(location.pathname);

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
    <div className={`ux-app-shell${isFullscreenMenu ? " ux-fullscreen-menu" : ""}`}>
      <OnboardingTour />
      {!isFullscreenMenu && <Navbar />}
      <OfflineBanner />
      {isFullscreenMenu ? (
        <Outlet />
      ) : (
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
      )}
      {!isFullscreenMenu && <Footer />}
    </div>
  );
}
