import { CATEGORY_LABELS } from "../constants/categories";
import { SUPERMARKET_LABELS } from "../constants/supermarkets";

const getPrimaryCategoryLabel = (item) => {
  const category = item.categories?.[0] || "OTROS";
  return CATEGORY_LABELS[category] || category;
};

export const buildProductsExportPrompt = (homeName, items = []) => {
  const sortedItems = [...items].sort((a, b) => {
    const categoryResult = getPrimaryCategoryLabel(a).localeCompare(
      getPrimaryCategoryLabel(b)
    );

    if (categoryResult !== 0) return categoryResult;
    return a.name.localeCompare(b.name);
  });
  const groups = sortedItems.reduce((acc, item) => {
    const categoryLabel = getPrimaryCategoryLabel(item);
    acc[categoryLabel] = acc[categoryLabel] || [];
    acc[categoryLabel].push(item);
    return acc;
  }, {});
  const productLines = Object.entries(groups).flatMap(([category, groupItems]) => [
    `## ${category}`,
    ...groupItems.map((item) => {
      const details = [
        item.description ? `descripcion: ${item.description}` : "",
        item.supermarket && item.supermarket !== "CUALQUIERA"
          ? `supermercado: ${
              SUPERMARKET_LABELS[item.supermarket] || item.supermarket
            }`
          : "",
        item.price ? `precio aprox: ${item.price}` : "",
      ].filter(Boolean);

      return `- ${item.name}${details.length ? ` (${details.join("; ")})` : ""}`;
    }),
    "",
  ]);

  return [
    `# Productos de NotApp - ${homeName || "Mi hogar"}`,
    "",
    "Quiero que me ayudes a hacer una lista de compra usando estos productos.",
    "Usa los nombres exactos de este catálogo siempre que puedas.",
    "",
    "Cuando me respondas, dame primero un bloque de productos para pegar/importar en NotApp con este formato:",
    "",
    "```text",
    "Nombre exacto del producto xCantidad",
    "Otro producto x2",
    "```",
    "",
    "Reglas:",
    "- Una línea por producto.",
    "- No añadas explicaciones antes del bloque de texto.",
    '- Después del bloque añade exactamente esta frase: "Copia el bloque anterior y pégalo en la importación de tu lista de NotApp."',
    "- Si necesitas un producto que no aparece en el catálogo, usa un nombre claro y corto.",
    "- Si dudas entre dos nombres, usa el que aparezca literalmente en el catálogo.",
    "",
    "Catálogo disponible:",
    "",
    ...productLines,
  ].join("\n");
};
