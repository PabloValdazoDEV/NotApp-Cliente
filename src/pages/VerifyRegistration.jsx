import AuthLayout from "../components/Auth/AuthLayout";
import AuthField from "../components/Auth/AuthField";
import AuthMessage from "../components/Auth/AuthMessage";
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
  const publicInviteToken = searchParams.get("invite") || undefined;
  const inviteToken = searchParams.get("inviteToken") || publicInviteToken;
  const [code, setCode] = useState("");
  const [messageInfo, setMessageInfo] = useState("");
  const [expiresInMinutes, setExpiresInMinutes] = useState(15);
  const navigate = useNavigate();
  const refetchUser = useSetAtom(fetchUser);

  const mutationVerify = useMutation({
    mutationFn: tryVerifyRegistration,
    onError: () => setMessageInfo("No se ha podido verificar el código. Vuelve a intentarlo."),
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
    onError: () => setMessageInfo("No se ha podido reenviar el código. Vuelve a intentarlo."),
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
    <AuthLayout title="Verifica tu correo" subtitle={<>Introduce el código de 6 cifras que hemos enviado a <strong>{email}</strong>.</>}>
      <AuthMessage message={messageInfo} success={Boolean(messageInfo && /enviado/i.test(messageInfo))} />
      <form onSubmit={onSubmit}>
        <AuthField label="Código de verificación" id="registration-code">
          <InputGeneral placeholder="000000" className="notapp-auth-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} />
        </AuthField>
        <p className="notapp-auth-caption">El código caduca en {expiresInMinutes} minutos.</p>
        <ButtonGeneral loading={mutationVerify.isPending} disabled={code.length !== 6} type="submit">Verificar y crear cuenta</ButtonGeneral>
      </form>
      <div className="notapp-auth-actions">
        <button type="button" onClick={onResend} disabled={mutationResend.isPending}>{mutationResend.isPending ? "Enviando…" : "Reenviar código"}</button>
        <Link to={publicInviteToken ? `/register?invite=${encodeURIComponent(publicInviteToken)}` : inviteToken ? `/register-special?token=${encodeURIComponent(inviteToken)}` : (import.meta.env.VITE_REGISTER || "/register")}>Volver al registro</Link>
      </div>
    </AuthLayout>
  );
}
