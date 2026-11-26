import { CATEGORY_LABELS } from "../../constants/categories";

export default function PillGenerical({ category }) {
  return <span className="ux-pill">{CATEGORY_LABELS[category] || category}</span>;
}
