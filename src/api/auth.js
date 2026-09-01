import api from "../api/config";
import Cookies from "js-cookie";
import { clearOfflineData } from "../utils/offlineStorage";

export const tryLogin = async (data) => {

  try {
    const response = await api.post("/login", data);

    if (response.data.token) {
      Cookies.set("token", response.data.token, { expires: 30 });
    }

    return response.data;
  } catch (error) {
    return { success: false, message: error.response.data.message };
  }
};

export const tryGoogleLogin = async ({ credential, inviteToken } = {}) => {
  if (!credential) {
    return { success: false, message: "No se recibió la respuesta de Google" };
  }

  try {
    const response = await api.post("/auth/google", {
      idToken: credential,
      inviteToken,
    });

    if (response.data.token) {
      Cookies.set("token", response.data.token, { expires: 30 });
    }

    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message ||
        "No se pudo iniciar sesión con Google",
    };
  }
};

export const tryClaimInvitation = async (inviteToken) => {
  try {
    const response = await api.post("/auth/claim-invitation", { inviteToken });
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message ||
        "No se pudo vincular la invitación",
    };
  }
};

export const tryRegister = async (data) => {
  const register = import.meta.env.VITE_REGISTER
  try {
    const response = await api.post(register, data);

    if (response.data.token) {
      Cookies.set("token", response.data.token, { expires: 30 });
    }
    return response.data;
  } catch (error) {
    return { success: false, message: error.response.data.message };
  }
};

export const tryVerifyRegistration = async ({ email, code, inviteToken }) => {
  try {
    const response = await api.post("/auth/register/verify", {
      email,
      code,
      inviteToken,
    });

    if (response.data.token) {
      Cookies.set("token", response.data.token, { expires: 30 });
    }

    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message ||
        "No se pudo verificar el registro",
    };
  }
};

export const tryResendRegistrationCode = async (email) => {
  try {
    const response = await api.post("/auth/register/resend", { email });
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message || "No se pudo reenviar el código",
    };
  }
};

export const tryRegisterSpecial = async (data) => {
  try {
    const response = await api.post("/member/register-special", data);

    if (response.data.token) {
      Cookies.set("token", response.data.token, { expires: 30 });
    }
    return response.data;
  } catch (error) {
    return { success: false, message: error.response.data.message };
  }
};

export const tryLogout = async (userId) => {
  Cookies.remove("token", { path: "/" });
  clearOfflineData(userId);
};

export const tryMe = async (token) => {
  try {
    const response = await api.get("/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    // console.log("Usuario desde /me:", response.data);
    return response.data;
  } catch (error) {
    console.error("Error en /me:", error.response?.data || error.message);
    return null;
  }
};

export const tryForgotPassword = async (data) => {
  try {
    const response = await api.post("/forgot-password", data);

    return response.data;
  } catch (error) {
    return { success: false, message: error.response.data.message };
  }
};


export const tryResetPassword = async ({data, token}) => {
  try {
    const response = await api.post(`/reset-password/${token}`, data);

    return response.data;
  } catch (error) {
    return { success: false, message: error.response.data.message };
  }
};

export const tryCheckToken = async ( token) => {
  try {
    const response = await api.get(`/check-token/${token}`);

    return response.data;
  } catch (error) {
    return { success: false, message: error.response.data.message };
  }
};
