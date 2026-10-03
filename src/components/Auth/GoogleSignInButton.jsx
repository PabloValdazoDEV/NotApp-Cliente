import { GoogleLogin } from "@react-oauth/google";
import { useEffect, useRef, useState } from "react";

const googleWebClientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID;

export default function GoogleSignInButton({ onCredential, disabled = false }) {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(280);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const updateWidth = () => setWidth(Math.max(200, Math.min(400, Math.floor(container.clientWidth))));
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  if (!googleWebClientId) return null;

  return (
    <div ref={containerRef} className={disabled ? "pointer-events-none opacity-50 w-full" : "w-full"} aria-disabled={disabled || undefined}>
      <GoogleLogin
        onSuccess={(response) => {
          if (response.credential) onCredential(response.credential);
        }}
        onError={() => onCredential(null)}
        theme="outline"
        size="large"
        text="continue_with"
        shape="rectangular"
        width={String(width)}
      />
    </div>
  );
}
