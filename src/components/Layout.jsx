import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import OnboardingTour from "./Onboarding/OnboardingTour";
import OfflineBanner from "./OfflineBanner";

export default function Layout() {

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
    <div className="ux-app-shell">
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
      <Footer />
    </div>
  );
}
