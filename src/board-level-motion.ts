import { nextBoardReturn, type BoardLevelRoute } from "./board-preview.mjs";
import { reducedVisualMotion } from "./graphics-preferences";
import { useLayoutEffect, useRef, useState } from "react";

type Piece = { cell: number; art: string; template: HTMLElement };
type Motion = { animation: Animation; offsetX: number; offsetY: number; cleanup: () => void };
type BoardChanges = {
  entering: string[]; leaving: string[];
  bench: {id: string; returns: number | "final"}[];
  moving: number;
};

function stepLevel(step: string | number | undefined) {
  const value = String(step).split(":")[0];
  return value === "final" ? Infinity : /^\d+$/.test(value) ? Number(value) : NaN;
}

const enterDuration = 460;
const leaveDuration = 320;
const badgeHold = 1000;

function createBadge(cell: HTMLElement, kind: "enter" | "leave" | "bench") {
  const badge = document.createElement("span");
  badge.className = "board-change-badge";
  badge.setAttribute("aria-hidden", "true");
  badge.dataset.kind = kind;
  if (kind === "bench") {
    const ns = "http://www.w3.org/2000/svg";
    const icon = document.createElementNS(ns, "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "2");
    icon.setAttribute("stroke-linecap", "round");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", "M10 2h4M12 10v4l2 2M19 7l1-1M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z");
    icon.append(path);
    badge.append(icon);
  } else {
    badge.textContent = kind === "enter" ? "+" : "−";
  }
  cell.append(badge);
  return badge;
}

function animateHeldBadge(cell: HTMLElement, kind: "enter" | "bench", delay: number) {
  const badge = createBadge(cell, kind);
  const total = enterDuration + badgeHold;
  const animation = badge.animate([
    { opacity: 0, transform: "translateY(4px) scale(.8)", offset: 0, easing: "ease-out" },
    { opacity: 1, transform: "none", offset: 140 / total },
    { opacity: 1, transform: "none", offset: (total - 180) / total, easing: "ease-in" },
    { opacity: 0, transform: "translateY(-4px) scale(.9)", offset: 1 },
  ], { duration: total, delay, fill: "both" });
  return { badge, animation };
}

export function useBoardLevelMotion(step: number | string | undefined, compId: string, route: BoardLevelRoute) {
  const enabled = step !== undefined;
  const lattice = useRef<HTMLDivElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);
  const last = useRef<{ compId: string; step: number | string | undefined; pieces: Map<string, Piece> }>(null);
  const running = useRef(new Map<string, Motion>());
  const [changes, setChanges] = useState<BoardChanges | null>(null);

  useLayoutEffect(() => {
    const grid = lattice.current;
    const layer = ghosts.current;
    if (!enabled || !grid || !layer) return;

    const cells = Array.from(grid.querySelectorAll<HTMLElement>(".tft-board-row > [data-board-cell]"));
    const previous = last.current?.compId === compId ? last.current : undefined;
    const pieces = new Map<string, Piece>();
    for (const [cell, element] of cells.entries()) {
      const id = element.dataset.championId;
      if (!id) continue;
      const art = element.dataset.boardArt;
      const visual = element.querySelector<HTMLElement>(".board-unit-visual");
      if (art === undefined || !visual) continue;
      const old = previous?.pieces.get(id);
      pieces.set(id, { cell, art, template: old?.art === art ? old.template : visual.cloneNode(true) as HTMLElement });
    }
    const hadBoard = last.current !== null;
    last.current = { compId, step, pieces };
    if (!previous) {
      if (hadBoard) {
        for (const motion of running.current.values()) motion.cleanup();
        setChanges(null);
      }
      return;
    }

    const previousPieces = previous.pieces;
    const entering = [...pieces.keys()].filter(id => !previousPieces.has(id));
    const leaving = [...previousPieces.keys()].filter(id => !pieces.has(id));
    const level = stepLevel(step);
    const future = stepLevel(previous.step) < level ? leaving.flatMap(id => {
      const returns = nextBoardReturn(id, level, route);
      return returns === undefined ? [] : [{id, returns}];
    }) : [];
    const benchById = new Map(future.map(entry => [entry.id, entry.returns]));
    const moving = [...pieces].filter(([id, next]) => previousPieces.has(id) && previousPieces.get(id)?.cell !== next.cell);
    if (!entering.length && !leaving.length && !moving.length) {
      if (previous.step !== step) setChanges({ entering, leaving, bench: [], moving: 0 });
      return;
    }

    const interrupted = new Map<string, { x: number; y: number }>();
    for (const [id, motion] of running.current) {
      const progress = motion.animation.effect?.getComputedTiming().progress ?? 0;
      interrupted.set(id, { x: motion.offsetX * (1 - progress), y: motion.offsetY * (1 - progress) });
      motion.cleanup();
    }
    setChanges({ entering, leaving: leaving.filter(id => !benchById.has(id)), bench: future, moving: moving.length });
    if (reducedVisualMotion()) return;
    const vacatedCells = new Set(leaving.map(id => previousPieces.get(id)!.cell));

    // Read the stationary lattice once. Relative positions are independent of scrolling in the app or overlay.
    const rect = grid.getBoundingClientRect();
    const points = cells.map(cell => {
      const bounds = cell.getBoundingClientRect();
      return { x: bounds.left - rect.left, y: bounds.top - rect.top };
    });

    function play(id: string, element: HTMLElement, effect: Animation, offsetX = 0, offsetY = 0, badge?: ReturnType<typeof animateHeldBadge>) {
      const completion = badge?.animation ?? effect;
      function cleanup() {
        completion.onfinish = null;
        badge?.animation.cancel();
        badge?.badge.remove();
        // Remove departing pieces before cancelling their filled fade.
        if (element.dataset.boardChange === "leave") element.remove();
        else delete element.dataset.boardChange;
        effect.cancel();
        running.current.delete(id);
      }
      running.current.set(id, { animation: effect, offsetX, offsetY, cleanup });
      completion.onfinish = cleanup;
    }

    for (const [id, next] of pieces) {
      const before = previousPieces.get(id);
      const cell = cells[next.cell];
      const visual = cell.querySelector<HTMLElement>(".board-unit-visual")!;
      if (!before) {
        cell.dataset.boardChange = "enter";
        const delay = vacatedCells.has(next.cell) ? leaveDuration - 60 : leaving.length ? 90 : 0;
        play(id, cell, visual.animate([
          { opacity: 0, transform: "translateY(9px) scale(.85)", offset: 0 },
          { opacity: 1, transform: "translateY(-2px) scale(1.045)", offset: .72 },
          { opacity: 1, transform: "none", offset: 1 },
        ], { duration: enterDuration, delay, easing: "ease-out", fill: "both" }),
        0, 0, animateHeldBadge(cell, "enter", delay));
        continue;
      }
      const oldOffset = interrupted.get(id);
      const x = points[before.cell].x - points[next.cell].x + (oldOffset?.x ?? 0);
      const y = points[before.cell].y - points[next.cell].y + (oldOffset?.y ?? 0);
      if (Math.abs(x) + Math.abs(y) < 1) continue;
      cell.dataset.boardChange = "move";
      play(id, cell, visual.animate([
        { transform: `translate(${x}px, ${y}px)` },
        { transform: "none" },
      ], { duration: 410, delay: vacatedCells.has(next.cell) ? 100 : 0, easing: "cubic-bezier(.24,.67,.32,1)", fill: "both" }), x, y);
    }

    for (const id of leaving) {
      const before = previousPieces.get(id)!;
      const point = points[before.cell];
      const oldOffset = interrupted.get(id);
      const ghost = document.createElement("div");
      ghost.className = "tft-hex occupied board-departing-piece";
      ghost.dataset.boardChange = "leave";
      ghost.style.left = `${point.x + (oldOffset?.x ?? 0)}px`;
      ghost.style.top = `${point.y + (oldOffset?.y ?? 0)}px`;
      const visual = before.template.cloneNode(true) as HTMLElement;
      ghost.append(visual);
      layer.append(ghost);
      const bench = benchById.has(id);
      const heldBadge = bench ? animateHeldBadge(ghost, "bench", 0) : undefined;
      if (!bench) createBadge(ghost, "leave").animate([
        { opacity: 0, transform: "translateY(4px) scale(.85)" },
        { opacity: 1, transform: "none" },
      ], { duration: 85, easing: "ease-out", fill: "both" });
      // A bench badge stays at the old cell while the portrait fades away.
      play(id, ghost, (bench ? visual : ghost).animate([
        { opacity: 1, transform: "none", offset: 0 },
        { opacity: .96, transform: "translate(-3px, -4px) scale(.98)", offset: .28 },
        { opacity: 0, transform: "translate(-11px, -13px) scale(.83)", offset: 1 },
      ], { duration: leaveDuration, easing: "ease-in-out", fill: "both" }), 0, 0, heldBadge);
    }
  });

  useLayoutEffect(() => {
    if (!enabled) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const active = running.current;
    function cancel() {
      for (const entry of active.values()) entry.cleanup();
    }
    motion.addEventListener("change", cancel);
    return () => {
      cancel();
      motion.removeEventListener("change", cancel);
    };
  }, [enabled]);

  return { lattice, ghosts, changes };
}
