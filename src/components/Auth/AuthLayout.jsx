import { FiShoppingBag } from "react-icons/fi";
import "./AuthLook.css";

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="notapp-auth">
      <header className="notapp-auth-intro">
        <span className="notapp-auth-symbol" aria-hidden="true"><FiShoppingBag /></span>
        <span className="notapp-auth-brand">NOTAPP</span>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </header>
      <section className="notapp-auth-card">{children}</section>
      {footer && <div className="notapp-auth-foot">{footer}</div>}
    </main>
  );
}
