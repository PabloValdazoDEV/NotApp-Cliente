import api from "./config";

const failure = (error, message) => ({
  success: false,
  message: error.response?.data?.message || message,
});

export const getCarryMissingOptions = async (sourceId) => {
  try {
    const response = await api.get(`/list/carry-missing/${sourceId}`);
    return response.data;
  } catch (error) {
    return failure(error, "No se han podido cargar las listas activas");
  }
};

export const carryMissingItems = async ({ list_id, ...body }) => {
  try {
    const response = await api.post(`/list/carry-missing/${list_id}`, body);
    return response.data;
  } catch (error) {
    return failure(error, "No se ha podido guardar lo que falta");
  }
};

export const undoCarryMissingItems = async ({ list_id, ...body }) => {
  try {
    const response = await api.post(`/list/carry-missing/${list_id}/undo`, body);
    return response.data;
  } catch (error) {
    return failure(error, "No se ha podido deshacer el traslado");
  }
};
