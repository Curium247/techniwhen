import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/sketchbook.css";
import "./styles/app.css";
import { App } from "./App";

if ("serviceWorker" in navigator && !window.TechniNative) {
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
