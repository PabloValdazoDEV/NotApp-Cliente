import PillGenerical from "../Pill/PillGenerical";
import { BiCartDownload } from "react-icons/bi";
import { MdOutlineEdit } from "react-icons/md";
import { SUPERMARKET_LABELS } from "../../constants/supermarkets";
import { FaCamera, FaExpand } from "react-icons/fa6";

export default function CardItem({ data, active, editClick, onImageClick }) {
  const isProductView = active?.productos;
  const categories = data.categories || [];
  const hasExtraInfo =
    Boolean(data.price) ||
    (data.supermarket && data.supermarket !== "CUALQUIERA") ||
    categories.length > 0;
  const description = data.description?.trim();
  const productImageUrl = data.image
    ? `https://res.cloudinary.com/${
        import.meta.env.VITE_NAME_CLOUDINARY
      }/image/upload/f_auto,q_auto,w_500/${data.image}`
    : "";

  return (
    <article className="flex w-full gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-sm transition hover:border-blue-200 hover:shadow-md sm:items-center sm:p-4">
      {data.image && (
        <button
          type="button"
          onClick={onImageClick}
          className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-gray-100 sm:h-28 sm:w-28"
          title="Editar imagen"
          aria-label="Editar imagen del producto"
        >
          <img
            src={productImageUrl}
            alt={data.name}
            className="h-full w-full object-cover"
          />
          <span className="absolute inset-0 hidden items-center justify-center bg-black/30 text-white group-hover:flex">
            <FaExpand />
          </span>
        </button>
      )}

      {!data.image && isProductView && (
        <button
          type="button"
          onClick={onImageClick}
          className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-gray-500 hover:border-(--color-primary) hover:text-(--color-primary) sm:h-28 sm:w-28"
          title="Añadir imagen"
          aria-label="Añadir imagen del producto"
        >
          <FaCamera className="text-2xl" />
        </button>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-bold leading-tight text-gray-950">
              {data.name}
            </h2>
            {description && (
              <p className="mt-1 break-words text-sm leading-snug text-gray-600">
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (isProductView) {
                editClick();
              }
            }}
            className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[color:var(--color-primary)] px-3 text-sm font-bold text-white shadow-sm hover:bg-blue-600 hover:scale-105 sm:w-28"
            aria-label={isProductView ? "Editar producto" : "Añadir producto"}
            title={isProductView ? "Editar producto" : "Añadir producto"}
          >
            {isProductView ? (
              <>
                <MdOutlineEdit className="text-xl" />
                <span>Editar</span>
              </>
            ) : (
              <>
                <BiCartDownload className="text-xl" />
                <span>Añadir</span>
              </>
            )}
          </button>
        </div>

        {hasExtraInfo && (
          <div className="flex min-w-0 flex-wrap gap-2">
            {data.price && (
              <PillGenerical category={`${data.price?.replace(".", ",")}€`} />
            )}
            {data.supermarket && data.supermarket !== "CUALQUIERA" && (
              <PillGenerical
                category={
                  SUPERMARKET_LABELS[data.supermarket] || data.supermarket
                }
              />
            )}
            {categories.map((category, index) => {
              return <PillGenerical key={index} category={category} />;
            })}
          </div>
        )}
      </div>
    </article>
  );
}
