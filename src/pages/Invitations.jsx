import { useAtomValue } from "jotai";
import { FiMail } from "react-icons/fi";
import { Link } from "react-router";
import { user } from "../store/userAtom";
import CardInvitation from "../components/Cards/CardInvitation";

export default function Invitations() {
  const currentUser = useAtomValue(user);
  const invitations = [...(currentUser?.invitations || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return (
    <section className="ux-invitations-page" aria-labelledby="invitations-title">
      <div className="ux-page-heading"><div><p className="ux-eyebrow">Compartir hogar</p><h1 id="invitations-title">Invitaciones</h1><p>Únete a los hogares que han compartido contigo.</p></div><span className="ux-count-pill">{invitations.length} pendientes</span></div>
      {invitations.length ? <div className="ux-invitation-list">{invitations.map(invitation => <CardInvitation key={invitation.id} data={invitation} />)}</div> : <div className="ux-empty-state"><FiMail aria-hidden="true" /><h2>No tienes invitaciones pendientes</h2><p>Cuando te inviten a un hogar, lo encontrarás aquí.</p><Link to="/home" className="ux-button ux-button-secondary">Ir a mis hogares</Link></div>}
    </section>
  );
}
