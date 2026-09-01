import { fetchUser } from "./store/userAtom";

import { Navigate, Routes, Route } from "react-router";
import { useSetAtom } from "jotai";
import { useEffect } from "react";
import { useUserAuth } from "./hooks/useUserAuth";
import { Toaster } from "react-hot-toast";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Layout from "./components/Layout";
import ResetPassword from "./pages/ResetPassword";
import Hogar from "./pages/Hogar";
import HogarV1 from "./pages/HogarAntiguo";

import "./global.css";
import CreateHogar from "./pages/CreateHogar";
import RegisterSpecial from "./pages/RegisterSpecial";
import VerifyRegistration from "./pages/VerifyRegistration";
import Profile from "./pages/Profile";
import ListDo from "./pages/ListDo";
import ListAdd from "./pages/ListAdd";
import Menu from "./pages/Menu";
import PublicMenu from "./pages/PublicMenu";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import CookiesPolicy from "./pages/CookiesPolicy";
import { PageSkeleton } from "./components/Skeleton/Skeleton";


const PublicRoute = ({ element, allowAuthenticated = false }) => {
  const { isAuth, loading } = useUserAuth();
  if (loading) return <PageSkeleton />;
  if (isAuth && !allowAuthenticated) return <Navigate to="/home" />;
  return element;
};
const PrivateRoute = ({ element }) => {
  const { isAuth, loading } = useUserAuth();
  if (loading) return <PageSkeleton />;
  if (!isAuth) return <Navigate to="/login" />;
  return element;
};

function App() {
  const fetchUserContext = useSetAtom(fetchUser);

  useEffect(() => {
    fetchUserContext();
  }, [fetchUserContext]);

  const register = import.meta.env.VITE_REGISTER;

  return (
    <>
      <Routes>
        <Route path="/privacidad" element={<PrivacyPolicy />} />
        <Route path="/cookies" element={<CookiesPolicy />} />
        <Route path="/menu-publico/:token" element={<PublicMenu />} />
        <Route path="/login" element={<PublicRoute element={<Login />} />} />
        <Route
          path={register}
          element={<PublicRoute element={<Register />} />}
        />
        <Route
          path="/reset-password"
          element={<PublicRoute element={<ResetPassword />} />}
        />
        <Route
          path="/register-special"
          element={
            <PublicRoute element={<RegisterSpecial />} allowAuthenticated />
          }
        />
        <Route
          path="/verify-registration"
          element={<PublicRoute element={<VerifyRegistration />} />}
        />
        <Route path="/" element={<PrivateRoute element={<Layout />} />}>
          <Route index element={<Home />} />
          <Route path="home" element={<Home />} />
          <Route path="crear-hogar" element={<CreateHogar />} />
          <Route path="hogar/:hogar_id" element={<Hogar />} />
          <Route path="hogar/:hogar_id/menu" element={<Menu />} />
          <Route path="hogar2/:hogar_id" element={<HogarV1 />} />
          <Route path="hogar/:hogar_id/:list_id/add" element={<ListAdd />} />
          <Route path="hogar/:hogar_id/:list_id/do" element={<ListDo />} />
          <Route path="profile" element={<Profile />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="top-center" reverseOrder={true} />
    </>
  );
}

export default App;
