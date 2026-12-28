import { fetchUser } from "./store/userAtom";

import { Navigate, Routes, Route, useParams, useLocation } from "react-router";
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

import "./global.css";
import "./styles/ux.css";
import "./styles/rediseno.css";
import CreateHogar from "./pages/CreateHogar";
import RegisterSpecial from "./pages/RegisterSpecial";
import VerifyRegistration from "./pages/VerifyRegistration";
import Profile from "./pages/Profile";
import Invitations from "./pages/Invitations";
import ListDo from "./pages/ListDo";
import ListAdd from "./pages/ListAdd";
import PublicMenu from "./pages/PublicMenu";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import CookiesPolicy from "./pages/CookiesPolicy";
import JoinHome from "./pages/JoinHome";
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

function HogarRoute() {
  const { hogar_id } = useParams();
  return <Hogar key={hogar_id} />;
}
function LegacyHogarRoute() {
  const { hogar_id } = useParams();
  const location = useLocation();
  return <Navigate to={`/hogar/${hogar_id}${location.search}${location.hash}`} replace />;
}
// El menú es una sección más del hogar.
function HomeMenuRoute() {
  const { hogar_id } = useParams();
  return <Navigate to={`/hogar/${hogar_id}?element=menu`} replace />;
}
function ListAddRoute() {
  const { hogar_id, list_id } = useParams();
  return <ListAdd key={`${hogar_id}:${list_id}`} />;
}

function App() {
  const fetchUserContext = useSetAtom(fetchUser);

  useEffect(() => {
    fetchUserContext();
  }, [fetchUserContext]);

  return (
    <>
      <Routes>
        <Route path="/privacidad" element={<PrivacyPolicy />} />
        <Route path="/cookies" element={<CookiesPolicy />} />
        <Route path="/menu-publico/:token" element={<PublicMenu />} />
        <Route path="/unirse/:token" element={<JoinHome />} />
        <Route path="/login" element={<PublicRoute element={<Login />} />} />
        <Route
          path="/register"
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
          <Route path="hogar/:hogar_id" element={<HogarRoute />} />
          <Route path="hogar/:hogar_id/menu" element={<HomeMenuRoute />} />
          <Route path="hogar2/:hogar_id" element={<LegacyHogarRoute />} />
          <Route path="hogar/:hogar_id/:list_id/add" element={<ListAddRoute />} />
          <Route path="hogar/:hogar_id/:list_id/do" element={<ListDo />} />
          <Route path="profile" element={<Profile />} />
          <Route path="invitations" element={<Invitations />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="top-center" reverseOrder={true} containerStyle={{ top: 76 }} toastOptions={{ style: { borderRadius: 12, fontSize: 13, maxWidth: "calc(100vw - 32px)" } }} />
    </>
  );
}

export default App;
