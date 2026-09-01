import { useEffect, useState } from "react";

const getOnlineState = () =>
  typeof navigator === "undefined" ? true : navigator.onLine;

export default function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(getOnlineState);

  useEffect(() => {
    const updateOnlineState = () => setIsOnline(getOnlineState());

    window.addEventListener("online", updateOnlineState);
    window.addEventListener("offline", updateOnlineState);

    return () => {
      window.removeEventListener("online", updateOnlineState);
      window.removeEventListener("offline", updateOnlineState);
    };
  }, []);

  return isOnline;
}
