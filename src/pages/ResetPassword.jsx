import AuthLayout from "../components/Auth/AuthLayout";
import AuthField from "../components/Auth/AuthField";
import PasswordInput from "../components/Auth/PasswordInput";
import PasswordRules from "../components/Auth/PasswordRules";
import AuthMessage from "../components/Auth/AuthMessage";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { tryResetPassword, tryCheckToken } from "../api/auth";
import { useNavigate, useSearchParams } from "react-router";
import { useSetAtom } from "jotai";
import { fetchUser } from "../store/userAtom";
import InputGeneral from "../components/Input/InputGeneral";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import { useEffect, useState } from "react";

export default function ResetPassword() {
  const [messageInfo, setMessageInfo] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingAnimation, setLoadingAnimation] = useState(false);
  const [validation, setValidation] = useState({
    passwordConfirm: false,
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

  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const mutation = useMutation({
    mutationFn: tryResetPassword,
    onSuccess: (response) => {
      setLoadingAnimation(false);
      if (response.message === "Contraseña actualizada correctamente") {
        reset();
        navigate("/login");
        refetchUser();
      }

      if (response.message !== "Server error") {
        setMessageInfo(response.message);
      }
    },
    onError: () => { setMessageInfo("No se ha podido completar la solicitud. Vuelve a intentarlo."); },
    onSettled: () => {
      setLoadingAnimation(false);
    },
  });

  const mutationCheckToken = useMutation({
    mutationFn: async (data) => {
      const response = await tryCheckToken(data);
      if (response.message !== "Token valido") {
        navigate("/login");
        refetchUser();
      }
    },
  });

  const password = watch("password");
  const passwordConfirm = watch("passwordConfirm");

  useEffect(() => {
    if (password) {
      setValue("password", password.trim());
      setValue("passwordConfirm", (passwordConfirm || "").trim());
    }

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
      passwordConfirm: Boolean(password) && password === passwordConfirm,
    }));
  }, [password, passwordConfirm, setValue]);

  const checkToken = mutationCheckToken.mutate;

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    checkToken(token);
  }, [checkToken, navigate, token]);

  const onSubmit = (data) => {
    if (loadingAnimation) return;

    if (!validation.passwordConfirm) {
      setMessageInfo("La contraseña no es la misma");
      return;
    }
    setLoadingAnimation(true);
    mutation.mutate({ data, token });
  };
  return (
    <AuthLayout title="Nueva contraseña" subtitle="Elige una contraseña para recuperar el acceso a tu cuenta.">
      <AuthMessage message={messageInfo} />
      <form onSubmit={handleSubmit(onSubmit)}>
        <AuthField label="Contraseña" id="password" error={errors.password && "Revisa los requisitos de la contraseña"}>
          <PasswordInput show={showPassword} onToggle={() => setShowPassword(!showPassword)} placeholder="Nueva contraseña" autoComplete="new-password" {...register("password", { required: true, pattern: { value: /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{7,}$/gm } })} />
        </AuthField>
        <PasswordRules validation={validation} />
        <AuthField label="Repite la contraseña" id="passwordConfirm" error={errors.passwordConfirm && "Confirma la contraseña"}>
          <InputGeneral placeholder="Repite la nueva contraseña" type={showPassword ? "text" : "password"} autoComplete="new-password" {...register("passwordConfirm", { required: true, pattern: { value: /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{7,}$/gm } })} />
        </AuthField>
        <ButtonGeneral loading={loadingAnimation} type="submit">Guardar contraseña</ButtonGeneral>
        <button type="button" className="notapp-auth-link" onClick={() => navigate("/login")}>Volver a iniciar sesión</button>
      </form>
    </AuthLayout>
  );
}
