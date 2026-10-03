import { useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import toast from "react-hot-toast";
import { getPublicHomeInvite, joinPublicHomeInvite } from "../api/member";
import { useUserAuth } from "../hooks/useUserAuth";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import ButtonSecondary from "../components/Buttons/ButtonSecondary";
import { PageSkeleton } from "../components/Skeleton/Skeleton";

export default function JoinHome() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { isAuth, loading: authLoading } = useUserAuth();

  const inviteQuery = useQuery({
    queryKey: ["publicHomeInvite", token],
    queryFn: () => getPublicHomeInvite(token),
    enabled: Boolean(token),
  });

  const {
    mutate: joinInvite,
    isPending: joinIsPending,
    isSuccess: joinIsSuccess,
    isError: joinIsError,
  } = useMutation({
    mutationFn: () => joinPublicHomeInvite(token),
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      toast.success(response.message || "Te has unido al hogar");
      navigate("/home");
    },
  });

  useEffect(() => {
    if (
      authLoading ||
      !isAuth ||
      !inviteQuery.data?.success ||
      inviteQuery.data.home?.isFull ||
      joinIsPending ||
      joinIsSuccess
    ) {
      return;
    }

    joinInvite();
  }, [
    authLoading,
    inviteQuery.data,
    isAuth,
    joinInvite,
    joinIsPending,
    joinIsSuccess,
  ]);

  if (authLoading || inviteQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (inviteQuery.data?.success === false || inviteQuery.error) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md text-center">
          <h1 className="text-2xl font-bold text-gray-900">
            Enlace no disponible
          </h1>
          <p className="mt-2 text-gray-600">
            {inviteQuery.data?.message || "El enlace de invitación no es válido o ha caducado."}
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex rounded-lg bg-[color:var(--color-primary)] px-4 py-3 font-semibold text-white no-underline"
          >
            Ir al login
          </Link>
        </div>
      </main>
    );
  }

  const home = inviteQuery.data?.home;
  const registerUrl = `/register?invite=${encodeURIComponent(token)}`;
  const loginUrl = `/login?invite=${encodeURIComponent(token)}`;

  if (isAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">Uniéndote al hogar…</h1>
          <p className="mt-2 text-gray-600">{home?.name}</p>
          {home?.isFull && (
            <p className="mt-4 text-sm font-semibold text-red-600">
              Este hogar ya ha alcanzado el límite de miembros.
            </p>
          )}
          {joinIsError && (
            <p className="mt-4 text-sm font-semibold text-red-600">
              No se ha podido completar la unión.
            </p>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
        <p className="text-sm font-bold uppercase tracking-wide text-[color:var(--color-primary)]">
          Invitación de NotApp
        </p>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">
          Te han invitado a {home?.name}
        </h1>
        <p className="mt-3 text-gray-600">
          Regístrate o inicia sesión para unirte y compartir listas, productos y compras.
        </p>
        {home?.isFull ? (
          <p className="mt-5 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
            Este hogar ya ha alcanzado el límite de miembros.
          </p>
        ) : (
          <div className="mt-6 flex flex-col gap-3">
            <ButtonGeneral type="button" onClick={() => navigate(registerUrl)}>
              Crear cuenta y unirme
            </ButtonGeneral>
            <ButtonSecondary type="button" onClick={() => navigate(loginUrl)}>
              Ya tengo cuenta
            </ButtonSecondary>
          </div>
        )}
      </div>
    </main>
  );
}
