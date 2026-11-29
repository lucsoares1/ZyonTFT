import { useEffect, useRef, useState } from "react";
import type { GraphicsMode } from "./graphics-preferences";
import type { PreviewStatus } from "./set19-types";

export function Set19Frame({visible, graphicsMode, customCursor}: {visible: boolean; graphicsMode: GraphicsMode; customCursor: boolean}) {
  const currentPin = useRef<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const active = useRef(visible);
  active.current = visible;
  const refreshCurrent = useRef<(() => void) | null>(null);
  const preferences = useRef({graphicsMode, customCursor});
  preferences.current = {graphicsMode, customCursor};
  const [url] = useState(() => new URL("?view=set19", location.href).href);
  useEffect(() => {
    let alive = true;
    let ready = false;
    const sendPin = (pinned: string | null, error?: string) => {
      currentPin.current = pinned;
      if (alive && ready) frame.current?.contentWindow?.postMessage({type:"zyon:set19-pin-state", pinned, error}, "*");
    };
    const syncPin = (state: {set19Pinned?: string | null}) => sendPin(state?.set19Pinned || null);
    const trackPin = window.zyon?.onState(syncPin);
    void window.zyon?.getState().then(syncPin);
    let lastSnapshot: PreviewStatus["snapshot"] = null;
    const pull = async (action: "get" | "refresh" | "manual") => {
      let result: PreviewStatus | null | undefined;
      try {
        result = await window.zyon?.set19Catalog?.(action);
      } catch { /* An open Electron process can still have an older IPC API. */ }
      if (!alive || !ready) return;
      if (result?.snapshot) lastSnapshot = result.snapshot;
      if (!lastSnapshot) {
        try {
          const { default: bundled } = await import("./generated/set19.json");
          lastSnapshot ??= bundled as unknown as PreviewStatus["snapshot"];
        } catch { /* An incomplete build might also be missing the bundled file. */ }
      }
      if (!alive || !ready) return;
      frame.current?.contentWindow?.postMessage({
        type: "zyon:set19-status",
        result: {
          snapshot: lastSnapshot,
          errors: result?.snapshot ? result.errors : { ...result?.errors, catalog: "Atualização das fontes indisponível." },
        } satisfies PreviewStatus,
        loading: action === "get",
        ...preferences.current,
      }, "*");
    };
    const receive = async (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "zyon:set19-ready") {
        if (ready) return;
        ready = true;
        sendPin(currentPin.current);
        await pull("get");
        await pull("refresh");
      } else if (ready && event.data?.type === "zyon:set19-refresh") {
        await pull("manual");
      } else if (ready && event.data?.type === "zyon:set19-pin") {
        const id = event.data.id;
        if (id !== null && (typeof id !== "string" || !/^s19-(blitz|meta)-[a-z0-9-]+$/.test(id))) return;
        try {
          const result = await window.zyon?.set19Pin?.(id);
          if (result && Object.hasOwn(result, "pinned")) sendPin(result.pinned ?? null);
          else sendPin(currentPin.current, result?.error || "A fixação está indisponível nesta janela.");
        } catch { sendPin(currentPin.current, "Não foi possível atualizar o overlay."); }
      }
    };
    const refresh = () => { if (ready && active.current && !document.hidden) void pull("refresh"); };
    refreshCurrent.current = refresh;
    window.addEventListener("message", receive);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => {
      alive = false;
      trackPin?.();
      window.clearInterval(timer);
      window.removeEventListener("message", receive);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => { if (visible) refreshCurrent.current?.(); }, [visible]);
  return <iframe ref={frame} hidden={!visible} title="Set 19 · Prismatic Tour" className="zy-set19-frame" src={url} />;
}
