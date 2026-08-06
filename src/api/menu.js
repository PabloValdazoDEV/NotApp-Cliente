import api from "./config";

export const getHomeMenu = async (homeId) => {
  try {
    const response = await api.get(`/menu/home/${homeId}`);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message: error.response?.data?.message || "No se ha podido cargar el menú",
    };
  }
};

export const previewMenuImport = async (data) => {
  try {
    const response = await api.post("/menu/import/preview", data);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message ||
        "No se ha podido interpretar el menú",
    };
  }
};

export const importMenu = async (data) => {
  try {
    const response = await api.post("/menu/import", data);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message || "No se ha podido importar el menú",
    };
  }
};

export const createPublicMenuToken = async (homeId) => {
  try {
    const response = await api.post(`/menu/home/${homeId}/public-token`);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message ||
        "No se ha podido crear el enlace público",
    };
  }
};

export const getPublicMenuToken = async (homeId) => {
  try {
    const response = await api.get(`/menu/home/${homeId}/public-token`);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message ||
        "No se ha podido preparar el enlace público",
    };
  }
};

export const getPublicMenu = async (token) => {
  try {
    const response = await api.get(`/menu/public/${token}`);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message || "No se ha podido cargar el menú",
    };
  }
};
