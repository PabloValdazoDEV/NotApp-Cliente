import api from "./config";

// Las funciones lanzan un Error con el mensaje del servidor para que
// react-query lo gestione (onError / error en useQuery).
const request = async (method, url, data, params) => {
  try {
    const response = await api.request({ method, url, data, params });
    return response.data;
  } catch (error) {
    const wrapped = new Error(error.response?.data?.message || error.userMessage || "No se pudo completar la acción.");
    wrapped.status = error.response?.status;
    throw wrapped;
  }
};

const base = "/menu/v2";

export const getMenuSetup = (homeId) => request("get", `${base}/home/${homeId}/setup`);
export const getMenuWeek = (homeId, start) => request("get", `${base}/home/${homeId}/week`, undefined, { start });
export const getLeftovers = (homeId, date, excludeDishId) =>
  request("get", `${base}/home/${homeId}/leftovers`, undefined, { date, exclude_dish: excludeDishId || undefined });

export const createDish = (homeId, data) => request("post", `${base}/home/${homeId}/dishes`, data);
export const updateDish = (dishId, data) => request("patch", `${base}/dishes/${dishId}`, data);
export const deleteDish = (dishId) => request("delete", `${base}/dishes/${dishId}`);
export const duplicateDish = (dishId, data) => request("post", `${base}/dishes/${dishId}/duplicate`, data);
export const copyWeek = (homeId, from, to) => request("post", `${base}/home/${homeId}/copy-week`, { from, to });

export const createMealType = (homeId, data) => request("post", `${base}/home/${homeId}/meal-types`, data);
export const updateMealType = (id, data) => request("patch", `${base}/meal-types/${id}`, data);
export const deleteMealType = (id) => request("delete", `${base}/meal-types/${id}`);
export const reorderMealTypes = (homeId, ids) => request("put", `${base}/home/${homeId}/meal-types/order`, { ids });

export const createDiner = (homeId, data) => request("post", `${base}/home/${homeId}/diners`, data);
export const updateDiner = (id, data) => request("patch", `${base}/diners/${id}`, data);
export const deleteDiner = (id) => request("delete", `${base}/diners/${id}`);
export const createGroup = (homeId, data) => request("post", `${base}/home/${homeId}/groups`, data);
export const updateGroup = (id, data) => request("patch", `${base}/groups/${id}`, data);
export const deleteGroup = (id) => request("delete", `${base}/groups/${id}`);

export const getRecipes = (homeId) => request("get", `${base}/home/${homeId}/recipes`);
export const getRecipe = (recipeId) => request("get", `${base}/recipes/${recipeId}`);
export const createRecipe = (homeId, data) => request("post", `${base}/home/${homeId}/recipes`, data);
export const updateRecipe = (recipeId, data) => request("put", `${base}/recipes/${recipeId}`, data);
export const setRecipeFavorite = (recipeId, favorite) => request("patch", `${base}/recipes/${recipeId}/favorite`, { favorite });
export const deleteRecipe = (recipeId) => request("delete", `${base}/recipes/${recipeId}`);
export const previewRecipeImport = (homeId, text) => request("post", `${base}/home/${homeId}/recipes/import/preview`, { text });
export const importRecipes = (homeId, recipes) => request("post", `${base}/home/${homeId}/recipes/import`, { recipes });
export const exportRecipes = (homeId) => request("get", `${base}/home/${homeId}/recipes/export`);
export const getRecipeVersions = (recipeId) => request("get", `${base}/recipes/${recipeId}/versions`);
export const getRecipeVersion = (versionId) => request("get", `${base}/recipe-versions/${versionId}`);
export const restoreRecipeVersion = (versionId) => request("post", `${base}/recipe-versions/${versionId}/restore`);
export const previewRecipeReplace = (recipeId, text) => request("post", `${base}/recipes/${recipeId}/replace/preview`, { text });
export const replaceRecipe = (recipeId, data) => request("post", `${base}/recipes/${recipeId}/replace`, data);
export const createRecipeVariant = (recipeId, label) => request("post", `${base}/recipes/${recipeId}/variants`, { label });
export const getDishRecipeSnapshot = (dishId) => request("get", `${base}/dishes/${dishId}/recipe-snapshot`);
export const saveMenuPreferences = (homeId, preferences) => request("put", `${base}/home/${homeId}/preferences`, { preferences });
export const getRecentDishes = (homeId, days = 14) => request("get", `${base}/home/${homeId}/recent-dishes`, undefined, { days });

export const previewMenuImportV2 = (homeId, data) => request("post", `${base}/home/${homeId}/menu/import/preview`, data);
export const importMenuV2 = (homeId, data) => request("post", `${base}/home/${homeId}/menu/import`, data);

export const previewShopping = (homeId, data) => request("post", `${base}/home/${homeId}/shopping/preview`, data);
export const applyShopping = (homeId, data) => request("post", `${base}/home/${homeId}/shopping/apply`, data);

export const getPublicMenuV2 = (token) => request("get", `${base}/public/${token}`);
