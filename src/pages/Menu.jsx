import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import toast from "react-hot-toast";
import MenuDisplay from "../components/Menu/MenuDisplay";
import ModalImportMenu from "../components/Menu/ModalImportMenu";
import { getHomeMenu, getPublicMenuToken } from "../api/menu";
import { PageSkeleton } from "../components/Skeleton/Skeleton";
import { copyTextToClipboard } from "../utils/clipboard";
import ModalFrame from "../components/Modal/ModalFrame";
import useOnlineStatus from "../hooks/useOnlineStatus";

function ShareMenuPanel({ url, onClose, onCopy }) {
  return (
    <ModalFrame title="Compartir menú" onClose={onClose} className="ux-menu-share" width="480px" footer={<div className="ux-menu-share-actions"><a href={url} target="_blank" rel="noopener noreferrer">Abrir</a><button type="button" onClick={onCopy}>Copiar enlace</button></div>}>
      <p>Cualquier persona con este enlace podrá consultar el menú del hogar. Tendrá acceso de solo lectura.</p>
      <input aria-label="Enlace público del menú" readOnly value={url} onFocus={(event) => event.target.select()} />
    </ModalFrame>
  );
}

export default function Menu() {
  const { hogar_id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [importedDate, setImportedDate] = useState(null);

  const {
    data,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["homeMenu", hogar_id],
    queryFn: () => getHomeMenu(hogar_id),
    refetchInterval: 60000,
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
    if (!isOnline) {
      toast.error("Compartir el menú necesita conexión a internet");
      return;
    }
    if (publicMenuUrl) {
      setShowSharePanel(true);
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
        isOnline={isOnline}
        focusDate={importedDate?.date}
        focusRevision={importedDate?.revision}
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
          weeks={data?.weeks || []}
          onClose={() => setShowImportModal(false)}
          onImported={(response) => {
            const date = response?.parsedMenu?.affectedDays?.[0] || response?.parsedMenu?.days?.[0]?.date;
            if (date) setImportedDate({ date, revision: Date.now() });
            queryClient.invalidateQueries({ queryKey: ["homeMenu", hogar_id] });
          }}
        />
      )}
    </>
  );
}
