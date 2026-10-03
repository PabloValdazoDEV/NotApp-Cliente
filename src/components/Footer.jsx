import { Link } from "react-router";

export default function Footer() {
  return (
    <footer className="ux-footer">
      <div className="ux-footer-inner">
        <p>
          © {new Date().getFullYear()} NotApp
        </p>
        <nav aria-label="Información legal">
          <Link to="/privacidad" className="text-gray-600 no-underline hover:text-(--color-primary)">
            Privacidad
          </Link>
          <Link to="/cookies" className="text-gray-600 no-underline hover:text-(--color-primary)">
            Cookies
          </Link>
        </nav>
      </div>
    </footer>
  );
}
