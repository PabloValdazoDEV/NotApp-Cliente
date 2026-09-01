import { useAtomValue, useSetAtom } from "jotai";
import { fetchUser, user } from "../store/userAtom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  assignPremiumHome,
  deleteAccount,
  getProfile,
  releasePremiumHome,
} from "../api/profile";
import { useNavigate } from "react-router";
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

const ONBOARDING_REPLAY_KEY = "notapp:onboarding:replay";
const PREMIUM_PLANS = new Set(["PREMIUM", "APP_OWNER"]);
const CLOUDINARY_NAME = import.meta.env.VITE_NAME_CLOUDINARY;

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

  const { data, error, isLoading } = useQuery({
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
  if (error) {
    navigate(-1);
  }

  const premiumHomes = data?.premium_homes;
  const canManagePremium = PREMIUM_PLANS.has(premiumHomes?.effective_plan);
  const premiumHomesRows = premiumHomes?.homes || [];
  const premiumMutationPending =
    mutationAssignPremiumHome.isPending || mutationReleasePremiumHome.isPending;

  return (
    <>
      <div className="flex flex-col w-full justify-center items-center gap-5">
        <div className="mt-2 w-40 h-40 mx-auto rounded-full overflow-hidden">
          <img
            src={`${
                userContext.image
                  ? `https://res.cloudinary.com/${
                      import.meta.env.VITE_NAME_CLOUDINARY
                    }/image/upload/f_auto,q_auto,w_500/${data.user.image}`
                  : "/Avatar.png"
              }`}
            alt="Preview imagen perfil"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:w-124 grid md:grid-cols-2 gap-5">
          <h2 className="col-span-1 md:col-span-2 text-center">
            Datos Personales
          </h2>
          <div className="w-full flex flex-col gap-1 col-span-1">
            <p>Nombre completo: </p>
            <p className="h-12 px-4 flex items-center rounded-lg border border-gray-200 bg-gray-50 text-gray-900">
              {data?.user.name}
            </p>
          </div>
          <div className="w-full flex flex-col gap-1 col-span-1">
            <p>Correo electronico: </p>
            <p className="h-12 px-4 flex items-center rounded-lg border border-gray-200 bg-gray-50 text-gray-900">
              {data?.user.email}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <ButtonGeneral
            type="button"
            children={"Editar perfil"}
            className="text-white"
            onClick={() => {
              setModalEdit(true);
            }}
          />
          <ButtonSecondary
            type="button"
            onClick={() => {
              localStorage.setItem(ONBOARDING_REPLAY_KEY, "true");
              window.dispatchEvent(new Event("notapp:onboarding:replay"));
              navigate("/home");
            }}
          >
            Ver tutorial
          </ButtonSecondary>
        </div>
      </div>
      <section className="mx-auto mt-8 flex w-full max-w-4xl flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-950">Plan</h2>
            <p className="text-sm text-gray-600">
              {premiumHomes?.effective_plan || "FREE"}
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
            Tu cuenta esta en plan free.
          </p>
        )}

        {canManagePremium && (
          <div className="grid gap-3 md:grid-cols-2">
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
      </section>
      <hr id="invitaciones" className="border-1 w-2/3 my-7 mx-auto" />
      <h2 className="text-center mb-3" id="invitations">
        Invitaciones
      </h2>

      <div className="flex flex-col gap-5">
        {data.user?.invitations.length === 0 ? (
          <p className="text-center">No tienes invitaciones</p>
        ) : (
          data?.user?.invitations.map((invitation, i) => {
            return <CardInvitation key={i} data={invitation} />;
          })
        )}
        {}
      </div>
      <section className="mx-auto mt-8 flex w-full max-w-4xl flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-bold text-red-700">Eliminar cuenta</h2>
          <p className="text-sm text-red-700">
            Borra tu perfil y tus datos personales. Los hogares compartidos se
            quedan con otro owner, y los hogares donde estes solo se borran por
            completo.
          </p>
          <p className="text-sm text-red-700">
            Cuando termine, te enviaremos un correo de confirmacion.
          </p>
        </div>
        <ButtonGeneral
          type="button"
          className="w-fit bg-red-600 hover:bg-red-700"
          onClick={() => setModalDeleteAccount(true)}
        >
          Eliminar cuenta
        </ButtonGeneral>
      </section>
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
