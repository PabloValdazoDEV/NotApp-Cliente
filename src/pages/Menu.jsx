import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import toast from "react-hot-toast";
import MenuDisplay from "../components/Menu/MenuDisplay";
import ModalImportMenu from "../components/Menu/ModalImportMenu";
import { getHomeMenu, getPublicMenuToken } from "../api/menu";
import { PageSkeleton } from "../components/Skeleton/Skeleton";
import { copyTextToClipboard } from "../utils/clipboard";

function ShareMenuPanel({ url, onClose, onCopy }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-gray-900/50 p-3 backdrop-blur-sm sm:items-center sm:justify-center">
      <div className="w-full rounded-2xl bg-white p-4 shadow-2xl sm:max-w-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-gray-950">Enlace público</h2>
            <p className="mt-1 text-sm font-semibold text-gray-500">
              Menú semanal del hogar
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-600"
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        <input
          readOnly
          value={url}
          onFocus={(event) => event.target.select()}
          className="mt-4 w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-3 text-sm font-semibold text-gray-900"
        />

        <div className="mt-3 grid grid-cols-2 gap-2">
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-sm font-bold text-blue-700"
          >
            Abrir
          </a>
          <button
            type="button"
            onClick={onCopy}
            className="h-11 rounded-lg bg-blue-600 text-sm font-bold text-white"
          >
            Copiar
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Menu() {
  const { hogar_id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);

  const {
    data,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["homeMenu", hogar_id],
    queryFn: () => getHomeMenu(hogar_id),
  });

  const publicTokenQuery = useQuery({
    queryKey: ["publicMenuToken", hogar_id],
    queryFn: () => getPublicMenuToken(hogar_id),
    enabled: Boolean(hogar_id) && data?.success !== false && !isLoading,
    staleTime: Infinity,
    retry: 1,
  });

  const publicMenuUrl = publicTokenQuery.data?.public_path
    ? `${window.location.origin}${publicTokenQuery.data.public_path}`
    : "";

  const copyPublicMenuUrl = async () => {
    if (!publicMenuUrl) return false;

    try {
      await copyTextToClipboard(publicMenuUrl);
      toast.success("Enlace público copiado");
      return true;
    } catch {
      setShowSharePanel(true);
      toast.error("No se ha podido copiar el enlace");
      return false;
    }
  };

  const handleShare = async () => {
    if (publicMenuUrl) {
      await copyPublicMenuUrl();
      return;
    }

    const result = await publicTokenQuery.refetch();
    const response = result.data;
    if (response?.success === false) {
      toast.error(response.message);
      return;
    }

    if (!response?.public_path) {
      toast.error("No se ha podido preparar el enlace");
      return;
    }

    setShowSharePanel(true);
  };

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#f5f7fb] p-5">
        <PageSkeleton />
      </div>
    );
  }

  if (data?.success === false) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#f5f7fb] p-5 text-center">
        <h1 className="text-2xl font-black text-gray-950">No se ha podido cargar el menú</h1>
        <p className="mt-2 text-gray-600">{data.message}</p>
        <button
          type="button"
          onClick={() => navigate(`/hogar/${hogar_id}`)}
          className="mt-5 rounded-lg bg-blue-600 px-4 py-3 text-sm font-bold text-white"
        >
          Volver al hogar
        </button>
      </div>
    );
  }

  return (
    <>
      <MenuDisplay
        homeName={data?.home?.name}
        weeks={data?.weeks || []}
        onBack={() => navigate(`/hogar/${hogar_id}`)}
        onImport={() => setShowImportModal(true)}
        onRefresh={() => refetch()}
        refreshing={isFetching}
        onShare={handleShare}
        shareLoading={publicTokenQuery.isFetching && !publicMenuUrl}
        autoResetToToday
      />

      {showSharePanel && publicMenuUrl && (
        <ShareMenuPanel
          url={publicMenuUrl}
          onClose={() => setShowSharePanel(false)}
          onCopy={copyPublicMenuUrl}
        />
      )}

      {showImportModal && (
        <ModalImportMenu
          homeId={hogar_id}
          homeName={data?.home?.name}
          onClose={() => setShowImportModal(false)}
          onImported={() => {
            queryClient.invalidateQueries({ queryKey: ["homeMenu", hogar_id] });
          }}
        />
      )}
    </>
  );
}
