import cursorFrames from "./cursor-frames.json";

type CursorRole = keyof typeof cursorFrames;

function frameUrl(role: CursorRole, frame: number) {
  return new URL(`assets/cursors/${role}/${frame}.png`, document.baseURI).href;
}

function cursorValue(role: CursorRole, frame: number) {
  const { hotspot, fallback } = cursorFrames[role];
  return `url(${JSON.stringify(frameUrl(role, frame))}) ${hotspot.join(" ")}, ${fallback}`;
}

export function installAppCursors(animated = true) {
  const root = document.documentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  for (const role of Object.keys(cursorFrames) as CursorRole[]) {
    root.style.setProperty(`--zy-cursor-${role}`, cursorValue(role, 0));
  }
  root.dataset.zyonCursors = "";

  if (!animated) return () => { delete root.dataset.zyonCursors; };

  const decoded = new Map<CursorRole, HTMLImageElement[]>();
  function loadFrames(role: CursorRole) {
    if (decoded.has(role)) return;
    const frames = Array.from({ length: cursorFrames[role].frames }, (_, index) => {
      const image = new Image();
      image.src = frameUrl(role, index);
      return image;
    });
    decoded.set(role, frames);
  }

  let target: HTMLElement | SVGElement | null = null;
  let previousCursor = "";
  let previousPriority = "";
  let timer: number | undefined;
  let lastFrame = "";
  let activeRole: CursorRole | null = null;

  function clearCursor() {
    window.clearInterval(timer);
    timer = undefined;
    target?.style.setProperty("cursor", previousCursor, previousPriority);
    target = null;
    lastFrame = "";
    activeRole = null;
  }

  function updateCursor() {
    if (!target?.isConnected || document.hidden || reducedMotion.matches) {
      clearCursor();
      return;
    }
    const role = getComputedStyle(target).getPropertyValue("--zy-cursor-role").trim() as CursorRole;
    if (!Object.hasOwn(cursorFrames, role)) {
      clearCursor();
      return;
    }

    const now = performance.now();
    if (activeRole !== role) {
      activeRole = role;
      loadFrames(role);
    }
    const { frames, frameMs } = cursorFrames[role];
    // Use elapsed time so a slow frame cannot delay the whole loop.
    const index = Math.floor(now / frameMs) % frames;
    const frame = decoded.get(role)?.[index];
    const key = `${role}:${index}`;
    if (key === lastFrame || !frame?.complete || !frame.naturalWidth) return;
    target.style.setProperty("cursor", cursorValue(role, index), "important");
    lastFrame = key;
  }

  function trackPointer(event: PointerEvent) {
    const element = event.target;
    if (event.pointerType !== "mouse" || reducedMotion.matches ||
        !(element instanceof HTMLElement || element instanceof SVGElement) || target === element) return;
    clearCursor();
    target = element;
    previousCursor = element.style.getPropertyValue("cursor");
    previousPriority = element.style.getPropertyPriority("cursor");
    updateCursor();
    if (target) timer = window.setInterval(updateCursor, 25);
  }

  document.addEventListener("pointerover", trackPointer, { passive: true });
  document.addEventListener("pointermove", trackPointer, { passive: true });
  root.addEventListener("pointerleave", clearCursor);
  window.addEventListener("blur", clearCursor);
  document.addEventListener("visibilitychange", clearCursor);
  reducedMotion.addEventListener("change", clearCursor);

  return () => {
    clearCursor();
    delete root.dataset.zyonCursors;
    document.removeEventListener("pointerover", trackPointer);
    document.removeEventListener("pointermove", trackPointer);
    root.removeEventListener("pointerleave", clearCursor);
    window.removeEventListener("blur", clearCursor);
    document.removeEventListener("visibilitychange", clearCursor);
    reducedMotion.removeEventListener("change", clearCursor);
  };
}
