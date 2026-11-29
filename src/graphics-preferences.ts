import { installAppCursors } from "./app-cursors";

export type GraphicsMode = "performance" | "balanced" | "quality";

export function normalizeGraphicsMode(value: unknown): GraphicsMode {
  return value === "performance" || value === "balanced" ? value : "quality";
}

export function graphicsMode() {
  return normalizeGraphicsMode(document.documentElement.dataset.graphicsMode);
}

export function reducedVisualMotion() {
  return graphicsMode() === "performance" || matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let cursorMode: "native" | "static" | "animated" = "native";
let stopCursors: (() => void) | undefined;

export function applyGraphicsPreferences(mode: unknown, customCursor: unknown, mainWindow = true) {
  const quality = normalizeGraphicsMode(mode);
  const root = document.documentElement;
  if (root.dataset.graphicsMode !== quality) root.dataset.graphicsMode = quality;
  if (!mainWindow) return;

  const next = customCursor === false ? "native" : quality === "quality" ? "animated" : "static";
  if (cursorMode === next) return;
  stopCursors?.();
  cursorMode = next;
  stopCursors = next === "native" ? undefined : installAppCursors(next === "animated");
}