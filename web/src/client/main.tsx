import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/playpen-sans-hebrew";
import "@fontsource/gveret-levin/hebrew-400.css";
import "@fontsource/gveret-levin/latin-400.css";
import "./styles/themes.css";
import "./styles/app.css";
import "./styles/sketch.css";
import { App } from "./App";

import { isNativeApp } from "./lib/native";

// The Android APK serves assets natively and runs its own background job — no Service Worker.
if ("serviceWorker" in navigator && !isNativeApp()) {
  const registerSw = () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        void reg.update();
      })
      .catch(() => {
        // Service worker registration may fail on non-HTTPS non-localhost origins
      });
  };

  if (document.readyState === "complete") {
    registerSw();
  } else {
    window.addEventListener("load", registerSw);
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
