import api from "../api/config";


export const postItem = async (data) => {

    try {
      const response = await api.post(`/item/create-item`, data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
  
      return response.data;
    } catch (error) {
      return { success: false, message: error.response.data.message };
    }
  };

export const updateItem = async (data) => {

    try {
      const response = await api.post(`/item/${data.item_id}`, data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
  
      return response.data;
    } catch (error) {
      return { success: false, message: error.response.data.message };
    }
  };

  export const deleteItem = async (data) => {
  try {
    const response = await api.delete(`/item/${data}`);
    return response
  } catch (error) {
    return { success: false, message: error.response.data.message };
  }
};

export const filterParamsItems = async (params) => {
  try {
    const response = await api.get(`/item/params/${params.id_home}`, {params});
    return response.data;
  } catch (error) {
    return { success: false, message: error.response?.data?.message || "Error al cargar productos" };
  }
};

export const searchItemImages = async (params) => {
  try {
    const queryParams = new URLSearchParams();

    Object.entries(params || {}).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return;

      if (Array.isArray(value)) {
        value.forEach((item) => {
          if (item === undefined || item === null || item === "") return;
          queryParams.append(key, item);
          queryParams.append(`${key}[]`, item);
        });
        return;
      }

      queryParams.append(key, value);
    });

    const excludedImageUrls = params?.excludedImageUrls || [];
    if (excludedImageUrls.length > 0) {
      queryParams.set("excludedImageUrlsJson", JSON.stringify(excludedImageUrls));
      queryParams.set("excludedImageUrlsCsv", excludedImageUrls.join(","));
    }

    const response = await api.get("/item/image-search", {
      params: queryParams,
    });
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message ||
        "No se han podido buscar imágenes para el producto",
    };
  }
};

export const importItemsFromHome = async (data) => {
  try {
    const response = await api.post("/item/import-from-home", data);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message || "Error al importar productos",
    };
  }
};

export const importStarterItems = async (data) => {
  try {
    const response = await api.post("/item/import-starter-products", data);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message:
        error.response?.data?.message || "Error al importar productos básicos",
    };
  }
};
