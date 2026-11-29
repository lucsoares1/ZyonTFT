import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource/anton";
import "@fontsource/jost/400.css";
import "@fontsource/jost/500.css";
import "@fontsource/jost/600.css";
import "@fontsource/jost/700.css";
import App from "./App";
import { Set19Workspace } from "./Set19Workspace";
import "./styles.css";
import "./workspace.css";
import "./tft-visuals.css";
import "./comp-guide.css";
import "./level-guide.css";
import "./game-guide.css";
import "./workspace-refresh.css";
import "./comp-tiers.css";
import "./overlay-refresh.css";
import "./shop-medal.css";
import "./zyon-design.css";
import "./control-room.css";
import "./duo.css";
import "./account.css";
import "./controls.css";
import "./updates.css";
import "./overlay-planner-polish.css";
import "./overlay-controls.css";
import "./planner-workbench.css";
import "./duo-requests.css";
import "./planner-studio.css";
import "./database-catalog.css";
import "./social-lobby.css";
import "./calibration.css";
import "./scrollbars.css";
import "./comp-performance.css";
import "./app-refinement.css";
import "./zyon-arena.css";
import "./zyon-prism.css";
import "./overlay-reference.css";
import "./product-theme.css";
import "./database-refinement.css";
import "./modular-overlay.css";
import "./overlay-champions.css";
import "./zyon-absol.css";
import "./set19.css";
import "./comp-overview.css";
import "./comp-motion.css";
import "./overlay-launcher-finish.css";
import "./settings-finish.css";
import "./duo-profile.css";
import "./overlay-duo.css";
import "./overlay-comp-library.css";
import { applyGraphicsPreferences } from "./graphics-preferences";
import './app-cursors.css';
import './graphics-settings.css';

const surface = new URLSearchParams(location.search).get("view");
if (!surface) {
  let saved;
  try { saved = JSON.parse(localStorage.getItem("zyon:v1") || "null"); } catch { /* Use defaults. */ }
  applyGraphicsPreferences(saved?.graphicsMode, saved?.customCursor);
} else if (["overlay", "launcher", "guide", "panel", "item-tooltip"].includes(surface)) {
  const sync = (state: { graphicsPreferences?: { graphicsMode?: unknown }; saved?: { graphicsMode?: unknown } }) =>
    applyGraphicsPreferences(state.graphicsPreferences?.graphicsMode ?? state.saved?.graphicsMode, false, false);
  window.zyon?.getState().then(sync).catch(() => {});
  window.zyon?.onState(sync);
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}>
      <filter id="zy-augment-remove-matte" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  5 5 5 0 -.15" result="iconAlpha" />
        <feComposite in="SourceGraphic" in2="iconAlpha" operator="in" />
      </filter>
    </svg>
    {surface === "set19" ? <Set19Workspace /> : <App />}
  </React.StrictMode>,
);
