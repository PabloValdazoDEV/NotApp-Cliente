import { FiChevronRight } from "react-icons/fi";
import { FaCamera } from "react-icons/fa6";
import { CATEGORY_LABELS } from "../../constants/categories";
import { SUPERMARKET_LABELS } from "../../constants/supermarkets";

// Fila del catálogo de productos: la foto abre su edición y el resto de la fila abre la ficha.
export default function CardItem({ data, editClick, onImageClick }) {
  const imageUrl = data.image
    ? `https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_200/${data.image}`
    : "";
  const details = [
    data.description?.trim(),
    ...(data.categories || []).map((category) => CATEGORY_LABELS[category] || category),
    data.supermarket && data.supermarket !== "CUALQUIERA" ? SUPERMARKET_LABELS[data.supermarket] || data.supermarket : null,
    data.price ? `${String(data.price).replace(".", ",")} €` : null,
  ].filter(Boolean);

  return (
    <div className="rd-product-row">
      <button type="button" className="rd-pic" onClick={onImageClick} aria-label={imageUrl ? `Cambiar la foto de ${data.name}` : `Añadir foto a ${data.name}`}>
        {imageUrl ? <img src={imageUrl} alt="" loading="lazy" /> : <FaCamera aria-hidden="true" style={{ fontSize: 18, color: "#8a9ab0" }} />}
      </button>
      <button type="button" className="rd-row" onClick={editClick} aria-label={`Editar ${data.name}`}>
        <span className="rd-row-text"><b>{data.name}</b>{details.length > 0 && <small>{details.join(" · ")}</small>}</span>
        <FiChevronRight className="rd-chev" aria-hidden="true" />
      </button>
    </div>
  );
}
