import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import { getPaginatedRows, getPaginationMeta } from "../../utils/pagination";

export default function Pagination({
  elementParams,
  setElementParams,
  dataParamsMutate,
  pageSize = 10,
  totalPages,
  hasNextPage,
}) {
  const currentPage = Number(elementParams?.page) || 1;
  const rows = getPaginatedRows(dataParamsMutate);
  const pagination = getPaginationMeta(dataParamsMutate);

  const resolvedTotalPages =
    totalPages || pagination?.totalPages || dataParamsMutate?.totalPages;

  const canGoNext =
    typeof hasNextPage === "boolean"
      ? hasNextPage
      : typeof pagination?.hasNextPage === "boolean"
        ? pagination.hasNextPage
        : resolvedTotalPages
          ? currentPage < resolvedTotalPages
          : rows.length >= pageSize;

  const canGoPrevious = currentPage > 1;

  if (!canGoPrevious && !canGoNext) {
    return null;
  }

  const goTo = (page) => setElementParams({ ...elementParams, page });

  return (
    <nav className="ux-pagination" aria-label="Páginas">
      <button type="button" onClick={() => goTo(currentPage - 1)} disabled={!canGoPrevious}>
        <MdChevronLeft aria-hidden="true" />
        <span>Anterior</span>
      </button>
      <span className="ux-pagination-current" aria-current="page">
        <span className="ux-pagination-word">Página </span>{currentPage}
        {resolvedTotalPages ? ` de ${resolvedTotalPages}` : ""}
      </span>
      <button type="button" onClick={() => goTo(currentPage + 1)} disabled={!canGoNext}>
        <span>Siguiente</span>
        <MdChevronRight aria-hidden="true" />
      </button>
    </nav>
  );
}
