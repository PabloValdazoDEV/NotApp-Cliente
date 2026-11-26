// Claves de react-query y mensajes de error del menú v2.
export const menuKeys = {
  setup: (homeId) => ["menuV2", homeId, "setup"],
  week: (homeId, start) => ["menuV2", homeId, "week", start],
  weeks: (homeId) => ["menuV2", homeId, "week"],
  recipes: (homeId) => ["menuV2", homeId, "recipes"],
  recipe: (recipeId) => ["menuV2Recipe", recipeId],
};

export const errorMessage = (error, fallback = "No se pudo completar la acción.") =>
  error?.message || fallback;
