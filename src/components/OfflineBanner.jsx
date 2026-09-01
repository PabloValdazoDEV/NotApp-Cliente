import useOnlineStatus from "../hooks/useOnlineStatus";

export default function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-800"
    >
      Sin conexión. Puedes consultar tus datos guardados y hacer la compra;
      los cambios se sincronizarán al recuperar internet.
    </div>
  );
}
