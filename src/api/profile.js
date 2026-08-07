import api from "../api/config";



export const updateProfile = async (data) => {

    try {
      const response = await api.post(`/profile/${data.user_id}`, data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
  
      return response.data;
    } catch (error) {
      return { success: false, message: error.response.data.message };
    }
  };
export const getProfile = async (data) => {

    try {
      const response = await api.get(`/profile/${data}`);
  
      return response.data;
    } catch (error) {
      return { success: false, message: error.response.data.message };
    }
  };

export const assignPremiumHome = async ({ user_id, home_id }) => {
  try {
    const response = await api.post(`/profile/${user_id}/premium-homes/${home_id}`);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message || "Error al asignar el hogar premium",
    };
  }
};

export const releasePremiumHome = async ({ user_id, home_id }) => {
  try {
    const response = await api.delete(
      `/profile/${user_id}/premium-homes/${home_id}`
    );
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message || "Error al liberar el hogar premium",
    };
  }
};

export const deleteAccount = async ({ user_id, password, confirmation }) => {
  try {
    const response = await api.delete(`/profile/${user_id}/account`, {
      data: {
        password,
        confirmation,
      },
    });
    return response.data;
  } catch (error) {
    return {
      success: false,
      message: error.response?.data?.message || "Error al eliminar la cuenta",
    };
  }
};
