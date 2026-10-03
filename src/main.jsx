import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { BrowserRouter } from "react-router";
import { GoogleOAuthProvider } from "@react-oauth/google";
import App from "./App.jsx";

const registerServiceWorker = () => {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("No se pudo registrar el service worker", error);
    });
  });
};

registerServiceWorker();

const queryClient = new QueryClient();
const googleWebClientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID;

const app = (
  <StrictMode>
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <App />
        {import.meta.env.DEV && import.meta.env.VITE_DEVTOOLS === "true" && <ReactQueryDevtools initialIsOpen={false} />}
      </QueryClientProvider>
    </BrowserRouter>
  </StrictMode>
);

createRoot(document.getElementById("root")).render(
  googleWebClientId ? (
    <GoogleOAuthProvider clientId={googleWebClientId}>{app}</GoogleOAuthProvider>
  ) : (
    app
  )
);
