import AuthLayout from "../components/Auth/AuthLayout";
import AuthField from "../components/Auth/AuthField";
import PasswordInput from "../components/Auth/PasswordInput";
import PasswordRules from "../components/Auth/PasswordRules";
import AuthMessage from "../components/Auth/AuthMessage";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { tryGoogleLogin, tryRegister } from "../api/auth";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useSetAtom } from "jotai";
import { fetchUser } from "../store/userAtom";
import InputGeneral from "../components/Input/InputGeneral";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import GoogleSignInButton from "../components/Auth/GoogleSignInButton";
import { useEffect, useState } from "react";

export default function Register() {
  const [messageInfo, setMessageInfo] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingAnimation, setLoadingAnimation] = useState(false);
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
  } = useForm();
  const navigate = useNavigate();
  const refetchUser = useSetAtom(fetchUser);
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get("invite");
  const loginPath = inviteToken ? `/login?invite=${encodeURIComponent(inviteToken)}` : "/login";

  const mutation = useMutation({
    mutationFn: tryRegister,
    onSuccess: (reponse) => {
      setLoadingAnimation(false);
      if (reponse.token) {
        reset();
        navigate("/");
        refetchUser();
        return;
      }

      if (reponse.message === "Código de verificación enviado") {
        navigate(
          `/verify-registration?email=${encodeURIComponent(
            reponse.email
          )}${inviteToken ? `&invite=${encodeURIComponent(inviteToken)}` : ""}`
        );
        return;
      }

      setMessageInfo(reponse.message);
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
    mutation.mutate({
      ...data,
      ...(inviteToken ? { inviteToken } : {}),
    });
  };

  const onGoogleCredential = (credential) => {
    if (!credential) {
      setMessageInfo("No se pudo completar el registro con Google");
      return;
    }
    if (loadingAnimation) return;
    setMessageInfo("");
    setLoadingAnimation(true);
    mutationGoogle.mutate({ credential, ...(inviteToken ? { inviteToken } : {}) });
  };
  return (
    <AuthLayout title="Crea tu cuenta" subtitle="Organiza la compra y compártela con tu hogar." footer={<p>¿Ya tienes una cuenta? <Link to={loginPath}>Iniciar sesión</Link></p>}>
      <AuthMessage message={messageInfo} />
      <form onSubmit={handleSubmit(onSubmit)}>
        <AuthField label="Nombre" id="name" error={errors.name && "El nombre es obligatorio"}>
          <InputGeneral placeholder="Cómo te llamas" type="text" autoComplete="name" {...register("name", { required: true })} />
        </AuthField>
        <AuthField label="Correo electrónico" id="email" error={errors.email && "El correo es obligatorio"}>
          <InputGeneral placeholder="tu@email.com" type="email" autoComplete="email" {...register("email", { required: true })} />
        </AuthField>
        <AuthField label="Contraseña" id="password" error={errors.password && "Revisa los requisitos de la contraseña"}>
          <PasswordInput show={showPassword} onToggle={() => setShowPassword(!showPassword)} placeholder="Crea una contraseña" autoComplete="new-password" {...register("password", { required: true, pattern: { value: /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{7,}$/gm } })} />
        </AuthField>
        <PasswordRules validation={validation} />
        <ButtonGeneral loading={loadingAnimation} type="submit">Crear cuenta</ButtonGeneral>
      </form>
      {Boolean(import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID) && <><div className="notapp-auth-separator">o continúa con</div><div className="notapp-auth-google"><GoogleSignInButton onCredential={onGoogleCredential} disabled={loadingAnimation} /></div></>}
    </AuthLayout>
  );
}
