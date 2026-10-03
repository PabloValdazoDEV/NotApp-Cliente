import AuthLayout from "../components/Auth/AuthLayout";
import AuthField from "../components/Auth/AuthField";
import PasswordInput from "../components/Auth/PasswordInput";
import PasswordRules from "../components/Auth/PasswordRules";
import AuthMessage from "../components/Auth/AuthMessage";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import {
  tryCheckToken,
  tryClaimInvitation,
  tryGoogleLogin,
  tryRegisterSpecial,
} from "../api/auth";
import { useNavigate, useSearchParams } from "react-router";
import { useAtomValue, useSetAtom } from "jotai";
import { fetchUser, user } from "../store/userAtom";
import InputGeneral from "../components/Input/InputGeneral";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import GoogleSignInButton from "../components/Auth/GoogleSignInButton";
import { useEffect, useState } from "react";

export default function RegisterSpecial() {
  const [messageInfo, setMessageInfo] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingAnimation, setLoadingAnimation] = useState(false);
  const [invitedEmail, setInvitedEmail] = useState("");
  const [validation, setValidation] = useState({
    pass7: false,
    passAZ: false,
    passN: false,
    passC: false,
  });

  const {
    handleSubmit,
    register,
    reset,
    formState: { errors },
    watch,
    setValue,
  } = useForm();
  const navigate = useNavigate();
  const refetchUser = useSetAtom(fetchUser);
  const userContext = useAtomValue(user);

  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const mutation = useMutation({
    mutationFn: tryRegisterSpecial,
    onSuccess: (response) => {
      setLoadingAnimation(false);
      if (response.token) {
        reset();
        navigate("/");
        refetchUser();
        return;
      }

      if (response.message === "Código de verificación enviado") {
        navigate(
          `/verify-registration?email=${encodeURIComponent(
            response.email
          )}&inviteToken=${encodeURIComponent(token)}`
        );
        return;
      }

      setMessageInfo(response.message);
    },
    onError: () => { setMessageInfo("No se ha podido completar la solicitud. Vuelve a intentarlo."); },
    onSettled: () => {
      setLoadingAnimation(false);
    },
  });
  const mutationGoogle = useMutation({
    mutationFn: tryGoogleLogin,
    onSuccess: (response) => {
      setLoadingAnimation(false);
      if (response.token) {
        reset();
        navigate("/");
        refetchUser();
        return;
      }
      setMessageInfo(response.message);
    },
    onError: () => { setMessageInfo("No se ha podido completar la solicitud. Vuelve a intentarlo."); },
    onSettled: () => {
      setLoadingAnimation(false);
    },
  });
  const mutationClaim = useMutation({
    mutationFn: tryClaimInvitation,
    onSuccess: (response) => {
      setLoadingAnimation(false);
      if (response.success) {
        navigate("/");
        refetchUser();
        return;
      }
      setMessageInfo(response.message);
    },
    onError: () => { setMessageInfo("No se ha podido completar la solicitud. Vuelve a intentarlo."); },
    onSettled: () => {
      setLoadingAnimation(false);
    },
  });

  const mutationCheckToken = useMutation({
    mutationFn: tryCheckToken,
    onSuccess: (response) => {
      if (response.message !== "Token valido") {
        navigate("/login");
        refetchUser();
        return;
      }

      if (response.email) {
        setInvitedEmail(response.email);
        setValue("email", response.email, { shouldValidate: true });
      }
    },
  });

  const checkToken = mutationCheckToken.mutate;

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    checkToken(token);
  }, [checkToken, navigate, token]);

  const password = watch("password");

  useEffect(() => {
    const pass7 = /^.{7,}$/;
    const passAZ = /(?=.*[A-Z])/;
    const passN = /(?=.*\d)/;
    const passC = /(?=.*[^A-Za-z\d])/;

    setValidation((prev) => ({
      ...prev,
      pass7: pass7.test(password || ""),
      passAZ: passAZ.test(password || ""),
      passN: passN.test(password || ""),
      passC: passC.test(password || ""),
    }));
  }, [password]);

  const onSubmit = (data) => {
    if (loadingAnimation) return;
    setLoadingAnimation(true);
    mutation.mutate({ ...data, token: token });
  };

  const onGoogleCredential = (credential) => {
    if (!credential) {
      setMessageInfo("No se pudo completar el registro con Google");
      return;
    }
    if (loadingAnimation) return;
    setMessageInfo("");
    setLoadingAnimation(true);
    mutationGoogle.mutate({ credential, inviteToken: token });
  };

  const onClaimInvitation = () => {
    if (!token || loadingAnimation) return;
    setMessageInfo("");
    setLoadingAnimation(true);
    mutationClaim.mutate(token);
  };
  return (
    <AuthLayout title="Te han invitado a un hogar" subtitle="Crea tu cuenta para aceptar la invitación." footer={!userContext && <p>¿Ya tienes cuenta? <a href="/login">Iniciar sesión</a> y volver al enlace de invitación.</p>}>
      <AuthMessage message={messageInfo} />
      {userContext ? (
        <div className="notapp-auth-claim">
          <p className="notapp-auth-info">Tienes una sesión iniciada como <strong>{userContext.email}</strong>.</p>
          <ButtonGeneral loading={loadingAnimation} onClick={onClaimInvitation} className="notapp-auth-primary">Aceptar con esta cuenta</ButtonGeneral>
          <p className="notapp-auth-caption">Si esta no es la cuenta correcta, cierra sesión y vuelve a abrir el enlace de invitación.</p>
        </div>
      ) : (
        <>
          <form onSubmit={handleSubmit(onSubmit)}>
            <AuthField label="Nombre" id="name" error={errors.name && "El nombre es obligatorio"}>
              <InputGeneral placeholder="Cómo te llamas" autoComplete="name" {...register("name", { required: true })} />
            </AuthField>
            <AuthField label="Correo electrónico" id="email" error={errors.email && "El correo es obligatorio"}>
              <InputGeneral placeholder="tu@email.com" type="email" autoComplete="email" readOnly={Boolean(invitedEmail)} {...register("email", { required: true })} />
            </AuthField>
            <AuthField label="Contraseña" id="password" error={errors.password && "Revisa los requisitos de la contraseña"}>
              <PasswordInput show={showPassword} onToggle={() => setShowPassword(!showPassword)} placeholder="Crea una contraseña" autoComplete="new-password" {...register("password", { required: true, pattern: { value: /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{7,}$/gm } })} />
            </AuthField>
            <PasswordRules validation={validation} />
            <ButtonGeneral loading={loadingAnimation} type="submit">Crear cuenta y unirme</ButtonGeneral>
          </form>
          {Boolean(import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID) && <><div className="notapp-auth-separator">o continúa con</div><div className="notapp-auth-google"><GoogleSignInButton onCredential={onGoogleCredential} disabled={loadingAnimation} /></div></>}
        </>
      )}
    </AuthLayout>
  );
}
