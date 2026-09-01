import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "es.pablovaldazo.notapp",
  appName: "NotApp",
  webDir: "dist",
  bundledWebRuntime: false,
  server: {
    // Solo se activa con CAPACITOR_ALLOW_CLEARTEXT=true para pruebas locales.
    cleartext: process.env.CAPACITOR_ALLOW_CLEARTEXT === "true",
  },
};

export default config;
