import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/atkinson-hyperlegible-next/400.css";
import "@fontsource/atkinson-hyperlegible-next/700.css";
import "./styles/app.css";
import App from "./App";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { IS_DEMO } from "./demo";

// The kept theme before the first paint (applied later in App, the first frame would flash the other one).
const theme = IS_DEMO ? null : localStorage.getItem("theme");
if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;

// The desktop app: web links open in the system browser. The window itself drops links opening a
// new window (target="_blank") and must never leave the app for a page.
if (isTauri()) {
  const open = (e: MouseEvent) => {
    if (e.button > 1) return;
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || !/^https?:/i.test(a.href)) return;
    e.preventDefault();
    void invoke("plugin:opener|open_url", { url: a.href }).catch(() => undefined);
  };
  document.addEventListener("click", open, true);
  document.addEventListener("auxclick", open, true);
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
