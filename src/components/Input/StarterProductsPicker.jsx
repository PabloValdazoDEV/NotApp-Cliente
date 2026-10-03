import { STARTER_PRODUCTS } from "../../constants/starterProducts";
import { CATEGORY_LABELS } from "../../constants/categories";
import ButtonSecondary from "../Buttons/ButtonSecondary";

export default function StarterProductsPicker({
  enabled,
  onEnabledChange,
  selectedIds,
  onSelectedIdsChange,
  includeImages = false,
  onIncludeImagesChange,
}) {
  const allSelected = selectedIds.length === STARTER_PRODUCTS.length;

  const toggleProduct = (productId) => {
    onSelectedIdsChange(
      selectedIds.includes(productId)
        ? selectedIds.filter((selectedId) => selectedId !== productId)
        : [...selectedIds, productId]
    );
  };

  const selectAll = () => {
    onSelectedIdsChange(STARTER_PRODUCTS.map((product) => product.id));
  };

  const selectNone = () => {
    onSelectedIdsChange([]);
  };

  return (
    <section className="notapp-starter-picker flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-bold text-gray-900">Productos iniciales</p>
          <p className="text-xs text-gray-500">
            Puedes cambiarlos ahora o importarlos más tarde.
          </p>
        </div>
        <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-gray-200">
          <button
            type="button"
            onClick={() => onEnabledChange(false)}
            className={`h-9 px-3 text-sm font-semibold ${
              !enabled
                ? "bg-[color:var(--color-primary)] text-white"
                : "bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            Desde cero
          </button>
          <button
            type="button"
            onClick={() => onEnabledChange(true)}
            className={`h-9 px-3 text-sm font-semibold ${
              enabled
                ? "bg-[color:var(--color-primary)] text-white"
                : "bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            Importar básicos
          </button>
        </div>
      </div>

      {enabled && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold text-gray-700">
              {selectedIds.length} de {STARTER_PRODUCTS.length} seleccionados
            </p>
            <div className="flex gap-2">
              <ButtonSecondary
                type="button"
                className="h-9 px-3 text-xs"
                disabled={allSelected}
                onClick={selectAll}
              >
                Seleccionar todos
              </ButtonSecondary>
              <ButtonSecondary
                type="button"
                className="h-9 px-3 text-xs"
                disabled={selectedIds.length === 0}
                onClick={selectNone}
              >
                No importar ninguno
              </ButtonSecondary>
            </div>
          </div>

          {onIncludeImagesChange && (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 transition hover:border-(--color-primary)">
              <input
                type="checkbox"
                checked={includeImages}
                onChange={(event) =>
                  onIncludeImagesChange(event.target.checked)
                }
                className="mt-1 h-4 w-4 accent-(--color-primary)"
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-gray-900">
                  Importar con fotos
                </span>
                {includeImages && (
                  <span className="mt-1 block text-xs leading-snug text-amber-700">
                    Buscar y subir fotos puede tardar un poco y necesita buena conexión.
                  </span>
                )}
              </span>
            </label>
          )}

          <div className="grid max-h-64 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {STARTER_PRODUCTS.map((product) => (
              <label
                key={product.id}
                className="flex cursor-pointer items-start gap-2 rounded-lg border border-gray-200 p-2.5 transition hover:border-(--color-primary) hover:bg-gray-50"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(product.id)}
                  onChange={() => toggleProduct(product.id)}
                  className="mt-1 h-4 w-4 accent-(--color-primary)"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight text-gray-900">
                    {product.name}
                  </span>
                  <span className="block text-xs text-gray-500">
                    {CATEGORY_LABELS[product.categories[0]] || "Otros"}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
