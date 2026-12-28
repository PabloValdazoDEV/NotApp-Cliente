import "../components/Auth/AccountLook.css";
import { useAtomValue, useSetAtom } from "jotai";
import { fetchUser, user } from "../store/userAtom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  assignPremiumHome,
  deleteAccount,
  getProfile,
  releasePremiumHome,
} from "../api/profile";
import { Link, useNavigate } from "react-router";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import { useEffect, useState } from "react";
import CardInvitation from "../components/Cards/CardInvitation";
import { useLocation } from "react-router";
import ModalEditProfile from "../components/Modal/ModalEditProfile";
import { ProfileSkeleton } from "../components/Skeleton/Skeleton";
import ButtonSecondary from "../components/Buttons/ButtonSecondary";
import toast from "react-hot-toast";
import ModalDeleteAccount from "../components/Modal/ModalDeleteAccount";
import { tryLogout } from "../api/auth";
import { FiBookOpen, FiChevronRight, FiEdit2, FiLogOut, FiMail } from "react-icons/fi";
import { FaCrown } from "react-icons/fa6";

const ONBOARDING_REPLAY_KEY = "notapp:onboarding:replay";
const PREMIUM_PLANS = new Set(["PREMIUM", "APP_OWNER"]);
const CLOUDINARY_NAME = import.meta.env.VITE_NAME_CLOUDINARY;

// Límites por hogar (los mismos que aplica el servidor en utils/plans.js).
const PLAN_LIMITS = [
  { label: "Miembros", free: 4, premium: 8 },
  { label: "Recetas", free: 40, premium: 1000 },
  { label: "Fotos", free: 50, premium: 500 },
];

const formatDate = (value) => {
  if (!value) return "";

  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
};

export default function Profile() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userContext = useAtomValue(user);
  const refetchUser = useSetAtom(fetchUser);
  const [modalEdit, setModalEdit] = useState(false);
  const [modalDeleteAccount, setModalDeleteAccount] = useState(false);

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["getProfile", userContext.id],
    queryFn: () => {
      return getProfile(userContext.id);
    },
  });

  const mutationAssignPremiumHome = useMutation({
    mutationFn: assignPremiumHome,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      toast.success(response.message || "Hogar premium asignado");
      queryClient.invalidateQueries({ queryKey: ["getProfile", userContext.id] });
    },
    onError: () => {
      toast.error("Error al asignar el hogar premium");
    },
  });

  const mutationReleasePremiumHome = useMutation({
    mutationFn: releasePremiumHome,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      toast.success(response.message || "Hogar premium liberado");
      queryClient.invalidateQueries({ queryKey: ["getProfile", userContext.id] });
    },
    onError: () => {
      toast.error("Error al liberar el hogar premium");
    },
  });

  const mutationDeleteAccount = useMutation({
    mutationFn: deleteAccount,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      if (response.email_sent === false) {
        toast(response.message);
      } else {
        toast.success(response.message || "Cuenta eliminada correctamente");
      }
      setModalDeleteAccount(false);
      tryLogout(userContext?.id);
      queryClient.clear();
      refetchUser();
      navigate("/login", { replace: true });
    },
    onError: () => {
      toast.error("Error al eliminar la cuenta");
    },
  });

  useEffect(() => {
    if (location.hash === "#invitations") {
      const element = document.getElementById("invitations");
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: "smooth" });
        }, 250);
      }
    }
  }, [location]);


  if (isLoading) {
    return <ProfileSkeleton />;
  }
  if (error || !data?.user) {
    return <section className="notapp-profile-error"><h1>Tu perfil</h1><p>No se ha podido cargar tu información.</p><ButtonSecondary onClick={() => refetch()}>Volver a intentar</ButtonSecondary></section>;
  }

  const premiumHomes = data?.premium_homes;
  const canManagePremium = PREMIUM_PLANS.has(premiumHomes?.effective_plan);
  const premiumHomesRows = premiumHomes?.homes || [];
  const premiumMutationPending =
    mutationAssignPremiumHome.isPending || mutationReleasePremiumHome.isPending;

  return (
    <>
      <main className="notapp-profile-page rd-page">
        <div className="rd-topbar" />
        <h1 className="rd-large">Perfil</h1>
        <section className="rd-me" aria-label="Tu cuenta">
          <button type="button" className="rd-me-avatar" onClick={() => setModalEdit(true)} aria-label="Cambiar foto o datos">
            <img src={data.user.image ? `https://res.cloudinary.com/${CLOUDINARY_NAME}/image/upload/f_auto,q_auto,w_240/${data.user.image}` : "/Avatar.png"} alt="" />
            <span className="rd-me-avatar-edit" aria-hidden="true"><FiEdit2 /></span>
          </button>
          <h2>{data.user.name}</h2>
          <p><FiMail aria-hidden="true" />{data.user.email}</p>
          <button type="button" className="rd-btn tint" onClick={() => setModalEdit(true)}>Editar perfil</button>
        </section>
        {!canManagePremium && (
          <section className="rd-plan-box" aria-label="Tu plan">
            <header>
              <span className="rd-plan-icon" aria-hidden="true"><FaCrown /></span>
              <div><small>Tu plan</small><b>{premiumHomes?.effective_plan === "APP_OWNER" ? "App Owner" : premiumHomes?.effective_plan === "PREMIUM" ? "Premium" : "Gratuito"}</b></div>
            </header>
            <p>Esto es lo que admite cada hogar. Con Premium, mucho más:</p>
            <ul className="rd-plan-limits">
              {PLAN_LIMITS.map((limit) => <li key={limit.label}><b>{limit.free}</b><span>{limit.label}</span><small>Premium: {limit.premium}</small></li>)}
            </ul>
          </section>
        )}
        <div className="notapp-profile-grid">
      {canManagePremium && <section className="notapp-profile-plan rd-card-section">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-950">Plan</h2>
            <p className="text-sm text-gray-600">
              {premiumHomes?.effective_plan === "APP_OWNER" ? "App Owner" : premiumHomes?.effective_plan === "PREMIUM" ? "Premium" : "Free"}
              {premiumHomes?.premium_expires_at
                ? ` hasta ${formatDate(premiumHomes.premium_expires_at)}`
                : ""}
            </p>
          </div>
          {canManagePremium && (
            <span className="w-fit rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700">
              {premiumHomes.assigned_premium_homes_count} de{" "}
              {premiumHomes.premium_home_slots} hogares premium
            </span>
          )}
        </div>

        {!canManagePremium && (
          <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
            Tu cuenta tiene el plan Free.
          </p>
        )}

        {canManagePremium && (
          <div className="notapp-premium-homes">
            {premiumHomesRows.length === 0 && (
              <p className="text-sm text-gray-600">
                No tienes hogares donde puedas gestionar premium.
              </p>
            )}
            {premiumHomesRows.map((home) => {
              const canAssign =
                !home.has_premium &&
                !home.premium_assigned_by_other_user &&
                premiumHomes.available_premium_home_slots > 0;
              const canRelease = Boolean(home.premium_can_release);
              const showReleaseButton = home.has_premium;
              const homeImageUrl = home.image
                ? `https://res.cloudinary.com/${CLOUDINARY_NAME}/image/upload/f_auto,q_auto,w_200/${home.image}`
                : "";

              return (
                <article
                  key={home.id}
                  className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-white">
                      {homeImageUrl ? (
                        <img
                          src={homeImageUrl}
                          alt={`Foto de ${home.name}`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gray-100 text-lg font-bold text-gray-400">
                          {home.name?.trim()?.charAt(0)?.toUpperCase() || "H"}
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words text-sm font-bold text-gray-950">
                          {home.name}
                        </h3>
                        <p className="text-xs text-gray-500">
                          {home.members_count || 0} miembros -{" "}
                          {home.product_image_count} fotos de producto
                        </p>
                      </div>
                      {home.has_premium && (
                        <span className="shrink-0 rounded-md bg-blue-600 px-2 py-1 text-xs font-bold text-white">
                          Premium
                        </span>
                      )}
                    </div>
                  </div>

                  {home.premium_assigned_by_other_user && (
                    <p className="text-xs text-gray-600">
                      Asignado por {home.premium_assigned_by_name || "otro miembro"}.
                    </p>
                  )}
                  {home.premium_locked && (
                    <p className="text-xs text-amber-700">
                      Bloqueado hasta {formatDate(home.premium_locked_until)}.
                    </p>
                  )}

                  {showReleaseButton ? (
                    <ButtonSecondary
                      type="button"
                      className="w-full"
                      disabled={!canRelease || premiumMutationPending}
                      loading={
                        mutationReleasePremiumHome.isPending &&
                        mutationReleasePremiumHome.variables?.home_id === home.id
                      }
                      onClick={() =>
                        mutationReleasePremiumHome.mutate({
                          user_id: userContext.id,
                          home_id: home.id,
                        })
                      }
                    >
                      Quitar premium
                    </ButtonSecondary>
                  ) : (
                    <ButtonGeneral
                      type="button"
                      className="w-full"
                      disabled={!canAssign || premiumMutationPending}
                      loading={
                        mutationAssignPremiumHome.isPending &&
                        mutationAssignPremiumHome.variables?.home_id === home.id
                      }
                      onClick={() =>
                        mutationAssignPremiumHome.mutate({
                          user_id: userContext.id,
                          home_id: home.id,
                        })
                      }
                    >
                      Asignar premium
                    </ButtonGeneral>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>}
        </div>
        {data.user.invitations?.length > 0 && (
          <section className="rd-invites-section" id="invitaciones" aria-labelledby="invitations">
            <h2 className="rd-section-title" id="invitations">Invitaciones <span className="rd-accordion-count">{data.user.invitations.length}</span></h2>
            <div className="notapp-invitation-list">{data.user.invitations.map((invitation) => <CardInvitation key={invitation.id} data={invitation} />)}</div>
          </section>
        )}
        <button type="button" className="rd-tutorial-card" onClick={() => { localStorage.setItem(ONBOARDING_REPLAY_KEY, "true"); window.dispatchEvent(new Event("notapp:onboarding:replay")); navigate("/home"); }}>
          <span className="rd-tutorial-icon" aria-hidden="true"><FiBookOpen /></span>
          <span className="rd-row-text"><b>Repasar el tutorial</b><small>Practica en un hogar de prueba, sin tocar tus listas.</small></span>
          <FiChevronRight aria-hidden="true" className="rd-chev" />
        </button>
        <button type="button" className="rd-logout" onClick={async () => { await tryLogout(userContext?.id); await refetchUser(); navigate("/login", { replace: true }); }}><FiLogOut aria-hidden="true" />Cerrar sesión</button>
        <footer className="rd-profile-foot">
          <nav className="rd-links" aria-label="Información legal"><Link to="/privacidad">Privacidad</Link><Link to="/cookies">Cookies</Link></nav>
          <button type="button" className="rd-delete-account" onClick={() => setModalDeleteAccount(true)}>Eliminar mi cuenta</button>
        </footer>
      </main>
      {modalEdit && (
        <ModalEditProfile
          clickClose={() => {
            setModalEdit(false);
          }}
        />
      )}
      {modalDeleteAccount && (
        <ModalDeleteAccount
          loading={mutationDeleteAccount.isPending}
          requiresPassword={
            data?.user?.requires_password ??
            (data?.user?.password_enabled !== false)
          }
          onClose={() => setModalDeleteAccount(false)}
          onSubmit={(formData) => {
            mutationDeleteAccount.mutate({
              user_id: userContext.id,
              ...formData,
            });
          }}
        />
      )}
    </>
  );
}
