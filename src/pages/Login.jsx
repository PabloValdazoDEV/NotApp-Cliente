import AuthLayout from "../components/Auth/AuthLayout";
import AuthField from "../components/Auth/AuthField";
import PasswordInput from "../components/Auth/PasswordInput";
import AuthMessage from "../components/Auth/AuthMessage";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { tryForgotPassword, tryGoogleLogin, tryLogin } from "../api/auth";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useSetAtom } from "jotai";
import { fetchUser } from "../store/userAtom";
import InputGeneral from "../components/Input/InputGeneral";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import GoogleSignInButton from "../components/Auth/GoogleSignInButton";
import { useEffect, useState } from "react";
import { joinPublicHomeInvite } from "../api/member";
import toast from "react-hot-toast";

export default function Login() {
  const [messageInfo, setMessageInfo] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [loadingAnimation, setLoadingAnimation] = useState(false);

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
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get("invite");
  const registerPath = inviteToken ? `/register?invite=${encodeURIComponent(inviteToken)}` : (import.meta.env.VITE_REGISTER || "/register");

  const mutation = useMutation({
    mutationFn: tryLogin,
    onSuccess: async (reponse) => {
      setLoadingAnimation(false);
      if (reponse.message === "Credenciales correctas" && reponse.token) {
        reset();
        if (inviteToken) {
          const joinResponse = await joinPublicHomeInvite(inviteToken);
          if (joinResponse?.success === false) {
            toast.error(joinResponse.message);
          } else {
            toast.success(joinResponse.message || "Te has unido al hogar");
          }
        }
        navigate("/");
        refetchUser();
      }

      if (reponse.message !== "Server error") {
        setMessageInfo(reponse.message);
      }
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
  const mutationForgotPassword = useMutation({
    mutationFn: tryForgotPassword,
    onSuccess: (reponse) => {
      setLoadingAnimation(false);
      if (reponse.message === "Correo de recuperación enviado") {
        reset();
        setMessageInfo(reponse.message);
      }

      if (reponse.message !== "Server error") {
        setMessageInfo(reponse.message);
      }
    },
    onError: () => { setMessageInfo("No se ha podido completar la solicitud. Vuelve a intentarlo."); },
    onSettled: () => {
      setLoadingAnimation(false);
    },
  });

  const onSubmitLogin = (data) => {
    if (loadingAnimation) return;
    setLoadingAnimation(true);
    mutation.mutate(data);
  };
  const onSubmitForgotPassword = (data) => {
    if (loadingAnimation) return;
    setLoadingAnimation(true);
    mutationForgotPassword.mutate({ email: data.email });
  };

  const onGoogleCredential = (credential) => {
    if (!credential) {
      setMessageInfo("No se pudo completar el login con Google");
      return;
    }
    if (loadingAnimation) return;
    setMessageInfo("");
    setLoadingAnimation(true);
    mutationGoogle.mutate({ credential, ...(inviteToken ? { inviteToken } : {}) });
  };

  const password = watch("password");

  useEffect(() => {
    if (password) {
      setValue("password", password.trim());
    }
  }, [password, setValue]);

  return (
    <AuthLayout
      title={forgotPassword ? "Recupera tu cuenta" : "Bienvenido de nuevo"}
      subtitle={forgotPassword ? "Te enviaremos un enlace para cambiar tu contraseña." : "Tus hogares y listas, siempre a mano."}
      footer={!forgotPassword && <p>¿No tienes una cuenta? <Link to={registerPath}>Crear cuenta</Link></p>}
    >
      <AuthMessage message={messageInfo} success={messageInfo === "Credenciales correctas" || messageInfo === "Correo de recuperación enviado"} />
      {!forgotPassword ? (
        <>
          <form onSubmit={handleSubmit(onSubmitLogin)}>
            <AuthField label="Correo electrónico" id="email" error={errors.email && "El correo es obligatorio"}>
              <InputGeneral placeholder="tu@email.com" type="email" autoComplete="email" {...register("email", { required: true })} />
            </AuthField>
            <AuthField label="Contraseña" id="password" error={errors.password?.type === "required" ? "La contraseña es obligatoria" : errors.password?.message}>
              <PasswordInput show={showPassword} onToggle={() => setShowPassword(!showPassword)} placeholder="Tu contraseña" autoComplete="current-password" {...register("password", { required: true, pattern: { value: /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{7,}$/gm, message: "La contraseña no cumple los requisitos mínimos" } })} />
            </AuthField>
            <button type="button" className="notapp-auth-link" onClick={() => { setMessageInfo(""); setForgotPassword(true); }}>¿Has olvidado tu contraseña?</button>
            <ButtonGeneral loading={loadingAnimation} type="submit">Iniciar sesión</ButtonGeneral>
          </form>
          {Boolean(import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID) && <><div className="notapp-auth-separator">o continúa con</div><div className="notapp-auth-google"><GoogleSignInButton onCredential={onGoogleCredential} disabled={loadingAnimation} /></div></>}
        </>
      ) : (
        <form onSubmit={handleSubmit(onSubmitForgotPassword)}>
          <AuthField label="Correo electrónico" id="email" error={errors.email && "El correo es obligatorio"}>
            <InputGeneral placeholder="tu@email.com" type="email" autoComplete="email" {...register("email", { required: true })} />
          </AuthField>
          <ButtonGeneral loading={loadingAnimation} type="submit">Enviar enlace</ButtonGeneral>
          <button type="button" className="notapp-auth-link" onClick={() => { setMessageInfo(""); setForgotPassword(false); }}>Volver a iniciar sesión</button>
        </form>
      )}
    </AuthLayout>
  );
}
