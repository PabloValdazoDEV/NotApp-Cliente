import { Link, useLocation, useNavigate } from "react-router";
import { useAtomValue, useSetAtom } from "jotai";
import { FiHome, FiMail, FiUser, FiLogOut } from "react-icons/fi";
import { tryLogout } from "../api/auth";
import { fetchUser, user } from "../store/userAtom";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const refreshUser = useSetAtom(fetchUser);
  const currentUser = useAtomValue(user);
  const invitationsCount = currentUser?.invitations?.length || 0;
  const isHome = location.pathname === "/" || location.pathname === "/home" || location.pathname.startsWith("/hogar");
  const cloudName = import.meta.env.VITE_NAME_CLOUDINARY;
  const avatar = currentUser?.image && cloudName
    ? `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto,w_96/${currentUser.image}`
    : null;
  const links = [
    { to: "/home", text: "Hogares", icon: <FiHome aria-hidden="true" />, active: isHome },
    { to: "/invitations", text: "Invitaciones", icon: <FiMail aria-hidden="true" />, active: location.pathname === "/invitations", count: invitationsCount },
    { to: "/profile", text: "Perfil", icon: <FiUser aria-hidden="true" />, active: location.pathname === "/profile", tour: "profile-link" },
  ];
  const logout = async () => {
    await tryLogout(currentUser?.id);
    await refreshUser();
    navigate("/login", { replace: true });
  };
  return (
    <header className="ux-navbar">
      <a className="ux-skip-link" href="#main-content">Ir al contenido</a>
      <div className="ux-navbar-inner">
        <Link to="/home" className="ux-brand" aria-label="NotApp · Mis hogares"><img src="/LogoNotApp.png" alt="NotApp" /></Link>
        <nav className="ux-primary-nav" aria-label="Navegación principal">
          {links.map(({ to, text, icon, active, count, tour }) => (
            <Link key={to} to={to} data-tour={tour} className={`ux-nav-link${active ? " is-active" : ""}`} aria-current={active ? "page" : undefined}>
              <span className="ux-nav-icon">{icon}{count > 0 && <span className="ux-nav-badge" aria-label={`${count} invitaciones pendientes`}>{count > 99 ? "99+" : count}</span>}</span>
              <span>{text}</span>
            </Link>
          ))}
        </nav>
        <div className="ux-account-actions">
          <Link to="/profile" className="ux-avatar-link" aria-label="Mi perfil">
            {avatar ? <img src={avatar} alt="" /> : <span>{(currentUser?.name || currentUser?.email || "N").slice(0, 1).toUpperCase()}</span>}
          </Link>
          <button type="button" onClick={logout} className="ux-icon-button ux-signout" aria-label="Cerrar sesión" title="Cerrar sesión"><FiLogOut aria-hidden="true" /></button>
        </div>
      </div>
    </header>
  );
}
