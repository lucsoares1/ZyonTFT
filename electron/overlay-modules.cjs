const PANELS = ["comp", "champions", "duo", "status"];

function normalizeOverlayLayout(value) {
  const position = value?.launcherPosition;
  const launcherPosition = Number.isFinite(position?.x) && Number.isFinite(position?.y)
    ? { x: Math.round(position.x), y: Math.round(position.y) }
    : { x: 16, y: 68 };
  const oldPanel = value?.presentation === "integrated" ? null : value?.pinnedPanel;
  const activePanel = [value?.activePanel, oldPanel].find(panel => PANELS.includes(panel)) ?? null;
  return {
    version: 1,
    presentation: "integrated",
    activePanel,
    launcherPosition,
    summaryCollapsed: !activePanel && value?.summaryCollapsed === true,
  };
}

function overlayAction(layout, action) {
  const next = normalizeOverlayLayout(layout);
  const panel = action?.panel;
  if (["open", "toggle", "close"].includes(action?.type) && !PANELS.includes(panel)) return next;
  switch (action?.type) {
    case "open":
      next.activePanel = panel;
      break;
    case "toggle":
      next.activePanel = next.activePanel === panel ? null : panel;
      break;
    case "close":
      if (next.activePanel === panel) next.activePanel = null;
      break;
    case "hidePanels":
      next.activePanel = null;
      break;
    case "summaryToggle":
      next.summaryCollapsed = !next.summaryCollapsed;
      next.activePanel = null;
      break;
    case "details":
    case "library":
      next.activePanel = "comp";
      break;
  }
  if (next.activePanel) next.summaryCollapsed = false;
  return next;
}

function launcherBounds(display, layout, safeTop = 0.82, summaryChampions = 0) {
  const { launcherPosition, summaryCollapsed, activePanel } = normalizeOverlayLayout(layout);
  const margin = 12;
  const availableHeight = Math.max(48, Math.floor(display.height * Math.min(0.9, Math.max(0.2, safeTop))) - 2 * margin);
  const availableWidth = Math.max(48, display.width - 2 * margin);
  const preferredWidth = summaryCollapsed ? 244 : Math.min(740, Math.max(568, Math.round(summaryChampions) * 58 + 44));
  const width = Math.min(preferredWidth, availableWidth);
  const x = Math.max(margin, Math.min(margin + availableWidth - width, launcherPosition.x));
  const y = Math.max(margin, Math.min(margin + availableHeight - Math.min(800, availableHeight), launcherPosition.y));
  const compactHeight = summaryChampions > 0 && !summaryCollapsed ? 196 : 42;
  const height = activePanel ? margin + availableHeight - y : compactHeight;
  return { x: display.x + x, y: display.y + y, width, height: Math.min(height, availableHeight) };
}

module.exports = { normalizeOverlayLayout, overlayAction, launcherBounds };
