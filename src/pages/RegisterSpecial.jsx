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

  useEffect(() => {
    if (!token) {
      console.log("no hay");
      navigate("/login");
    }
    mutationCheckToken.mutate(token);
  }, []);

  const password = watch("password");

  useEffect(() => {
    const pass7 = /^.{7,}$/;
    const passAZ = /(?=.*[A-Z])/;
    const passN = /(?=.*\d)/;
    const passC = /(?=.*[^A-Za-z\d])/;

    setValidation((prev) => ({
      ...prev,
      pass7: pass7.test(password),
      passAZ: passAZ.test(password),
      passN: passN.test(password),
      passC: passC.test(password),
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
    <>
      <div className="max-w-80 mx-auto items-center min-h-screen flex flex-col">
        <div className="flex flex-grow container w-auto gap-8 items-center">
          <div className="w-full">
            <h2 className="text-2xl font-bold mb-6 text-center">Registro</h2>
            {userContext ? (
              <div className="space-y-5 text-center">
                <p>
                  Ya tienes una sesión iniciada como {userContext.email}.
                </p>
                {messageInfo && (
                  <div className="text-center bg-red-400 px-4 py-2 rounded-md">
                    <p className="text-white font-medium">{messageInfo}</p>
                  </div>
                )}
                <ButtonGeneral
                  loading={loadingAnimation}
                  onClick={onClaimInvitation}
                  children="Vincular invitación a esta cuenta"
                  className="text-white w-full"
                />
                <p className="text-xs text-gray-500">
                  Si esta no es la cuenta correcta, cierra sesión y vuelve a
                  abrir el enlace de invitación.
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-6 flex flex-col justify-center"
              >
              {messageInfo && (
                <div className={`text-center bg-red-400 px-4 py-2 rounded-md`}>
                  <p className=" text-white font-medium ">{messageInfo}</p>
                </div>
              )}
              <div className=" relative">
                <InputGeneral
                  placeholder="Nombre"
                  type="text"
                  id="name"
                  name="name"
                  {...register("name", { required: true })}
                />
                {errors.name && (
                  <p className="text-red-500 text-xs absolute top-[-18px] left-0">
                    Campo obligatorio
                  </p>
                )}
              </div>
              <div className=" relative">
                <InputGeneral
                  placeholder="Email"
                  type="email"
                  id="email"
                  name="email"
                  {...register("email", { required: true })}
                  readOnly={Boolean(invitedEmail)}
                  className={invitedEmail ? "bg-gray-100 text-gray-500" : ""}
                />
                {errors.email && (
                  <p className="text-red-500 text-xs absolute top-[-18px] left-0">
                    Campo obligatorio
                  </p>
                )}
              </div>
              <div className=" relative">
                <InputGeneral
                  placeholder="Contraseña"
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  autoComplete="new-password"
                  {...register("password", {
                    required: true,
                    pattern: {
                      value: /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{7,}$/gm,
                    },
                  })}
                />
                {errors.password?.type === "required" && (
                  <p className="text-red-500 text-xs absolute top-[-18px] left-0">
                    Campo obligatorio
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center hover:scale-105"
                >
                  {showPassword ? "🙊" : "🙈"}
                </button>
              </div>
              <div>
                <h4>La contraseña debe contener lo siguiente:</h4>
                <ul>
                  <li
                    className={` ${
                      validation.pass7 ? "text-green-500" : "text-red-500"
                    } text-sm`}
                  >
                    Tener al menos 7 caracteres
                  </li>
                  <li
                    className={` ${
                      validation.passAZ ? "text-green-500" : "text-red-500"
                    } text-sm`}
                  >
                    Incluir una letra mayúscula
                  </li>
                  <li
                    className={` ${
                      validation.passN ? "text-green-500" : "text-red-500"
                    } text-sm`}
                  >
                    Incluir al menos un número
                  </li>
                  <li
                    className={` ${
                      validation.passC ? "text-green-500" : "text-red-500"
                    } text-sm`}
                  >
                    Incluir al menos un carácter especial
                  </li>
                </ul>
              </div>
              <ButtonGeneral
                loading={loadingAnimation}
                children={"Registrar"}
                type="submit"
                className="text-white"
              />
              </form>
            )}
            {!userContext && Boolean(import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID) && (
              <div className="mt-6 flex flex-col items-center gap-3">
                <span className="text-sm text-gray-500">
                  O acepta la invitación con
                </span>
                <GoogleSignInButton
                  onCredential={onGoogleCredential}
                  disabled={loadingAnimation}
                />
                <p className="text-xs text-center text-gray-500">
                  Si el correo de Google es diferente al de la invitación, el
                  enlace de invitación autoriza a asociar ambas cuentas.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
