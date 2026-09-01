import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSetAtom } from "jotai";
import { Link, useNavigate, useSearchParams } from "react-router";
import {
  tryResendRegistrationCode,
  tryVerifyRegistration,
} from "../api/auth";
import { fetchUser } from "../store/userAtom";
import InputGeneral from "../components/Input/InputGeneral";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";

export default function VerifyRegistration() {
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") || "";
  const inviteToken = searchParams.get("inviteToken") || undefined;
  const [code, setCode] = useState("");
  const [messageInfo, setMessageInfo] = useState("");
  const [expiresInMinutes, setExpiresInMinutes] = useState(15);
  const navigate = useNavigate();
  const refetchUser = useSetAtom(fetchUser);

  const mutationVerify = useMutation({
    mutationFn: tryVerifyRegistration,
    onSuccess: (response) => {
      if (response.token) {
        refetchUser();
        navigate("/");
        return;
      }
      setMessageInfo(response.message);
    },
  });

  const mutationResend = useMutation({
    mutationFn: tryResendRegistrationCode,
    onSuccess: (response) => {
      if (response.expires_in_minutes) {
        setExpiresInMinutes(response.expires_in_minutes);
      }
      setMessageInfo(response.message);
    },
  });

  useEffect(() => {
    if (!email) navigate("/register", { replace: true });
  }, [email, navigate]);

  const onSubmit = (event) => {
    event.preventDefault();
    const cleanCode = code.replace(/\D/g, "");
    if (cleanCode.length !== 6 || mutationVerify.isPending) return;

    setMessageInfo("");
    mutationVerify.mutate({ email, code: cleanCode, inviteToken });
  };

  const onResend = () => {
    if (!email || mutationResend.isPending) return;
    setMessageInfo("");
    mutationResend.mutate(email);
  };

  return (
    <div className="max-w-80 mx-auto items-center min-h-screen flex flex-col">
      <div className="flex flex-grow w-full items-center">
        <div className="w-full space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-3">Verifica tu email</h2>
            <p className="text-sm text-gray-600">
              Hemos enviado un código de 6 cifras a <strong>{email}</strong>.
              Caduca en {expiresInMinutes} minutos.
            </p>
          </div>

          {messageInfo && (
            <div className="text-center bg-red-400 px-4 py-2 rounded-md">
              <p className="text-white font-medium">{messageInfo}</p>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-5">
            <InputGeneral
              placeholder="Código de verificación"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
            />
            <ButtonGeneral
              loading={mutationVerify.isPending}
              disabled={code.length !== 6}
              type="submit"
              className="text-white w-full"
            >
              Verificar y crear cuenta
            </ButtonGeneral>
          </form>

          <div className="flex flex-col items-center gap-3 text-center">
            <button
              type="button"
              onClick={onResend}
              disabled={mutationResend.isPending}
              className="text-sm font-semibold text-(--color-primary) disabled:opacity-50"
            >
              {mutationResend.isPending ? "Enviando..." : "Reenviar código"}
            </button>
            <Link to="/register" className="text-sm">
              Volver al registro
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
