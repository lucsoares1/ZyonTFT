import { useEffect, useRef } from "react";

/**
 * Looping tactical pixel-grid background inspired by absol.lol's .features-pixel-bg.
 * Draws a subtle 24px grid with gentle, punctual pulsing crimson & lime pixel cells.
 */
export function TacticalPixelBg() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const CELL = 28;
    let rafId = 0;
    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;

    type Pulse = {
      col: number;
      row: number;
      born: number;
      life: number;
      peak: number;
      lime: boolean;
    };
    const pulses: Pulse[] = [];
    let lastSpawn = 0;

    function resize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);
      drawStaticGrid();
    }

    resize();
    window.addEventListener("resize", resize);

    function drawStaticGrid() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(226, 44, 75, 0.085)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (let x = 0; x <= width; x += CELL) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      for (let y = 0; y <= height; y += CELL) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();
    }

    let lastDraw = 0;
    function tick(now: number) {
      if (!ctx) return;
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 1000 / 24) return;
      lastDraw = now;
      drawStaticGrid();

      if (now - lastSpawn > 240 && pulses.length < 18 && cols > 0 && rows > 0) {
        lastSpawn = now;
        pulses.push({
          col: Math.floor(Math.random() * cols),
          row: Math.floor(Math.random() * rows),
          born: now,
          life: 1600 + Math.random() * 1400,
          peak: 0.09 + Math.random() * 0.14,
          lime: Math.random() < 0.24,
        });
      }

      for (let i = pulses.length - 1; i >= 0; i -= 1) {
        const p = pulses[i];
        const t = (now - p.born) / p.life;
        if (t >= 1) {
          pulses.splice(i, 1);
          continue;
        }
        const alpha = Math.sin(t * Math.PI) * p.peak;
        ctx.fillStyle = p.lime
          ? `rgba(193, 255, 70, ${alpha.toFixed(3)})`
          : `rgba(226, 44, 75, ${alpha.toFixed(3)})`;
        ctx.fillRect(p.col * CELL + 1, p.row * CELL + 1, CELL - 1.5, CELL - 1.5);
      }

    }

    function syncMotion() {
      window.cancelAnimationFrame(rafId);
      if (motion.matches || document.hidden) drawStaticGrid();
      else rafId = window.requestAnimationFrame(tick);
    }
    syncMotion();
    motion.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      motion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncMotion);
    };
  }, []);

  return <canvas ref={canvasRef} className="zy-pixel-bg" aria-hidden="true" />;
}
