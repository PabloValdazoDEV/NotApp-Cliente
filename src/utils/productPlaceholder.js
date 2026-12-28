import { CATEGORY_COLORS } from "../constants/categories";

// Producto sin foto: la inicial sobre el color de su categoría.
export const productPlaceholder = (product) => {
  const color = CATEGORY_COLORS[product?.categories?.[0]] || "#c9d3e2";
  return { style: { background: `${color}55`, color: "#2b3a55" }, letter: (product?.name || "?").trim().charAt(0).toUpperCase() };
};
