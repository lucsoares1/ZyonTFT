import { startTransition, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { reducedVisualMotion } from "./graphics-preferences";

const entranceHeight = 14;

export function CompDetailsMotion({ children, instant = false }: { children: ReactNode; instant?: boolean }) {
  if (!instant) return <AnimatedCompDetails>{children}</AnimatedCompDetails>;
  if (children == null) return null;
  return <div className="zy-comp-motion"><div className="comp-expanded">{children}</div></div>;
}

function AnimatedCompDetails({ children }: { children: ReactNode }) {
  const open = children != null;
  const lastContent = useRef<ReactNode>(null);
  const shell = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const [retained, setRetained] = useState(false);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    if (open) setRetained(true);
  }, [open]);

  useLayoutEffect(() => {
    if (open && ready) lastContent.current = children;
  }, [open, ready, children]);

  useEffect(() => {
    if (!open || ready) return;
    // Give the green edge a paint before mounting the board and equipment.
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => startTransition(() => setReady(true)));
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [open, ready]);

  useLayoutEffect(() => {
    const frame = shell.current;
    if (!frame) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (open && !ready) {
      if (reducedVisualMotion()) setReady(true);
      return;
    }

    function settle() {
      animation.current?.cancel();
      animation.current = null;
      frame?.removeAttribute("data-motion");
      if (!open) {
        lastContent.current = null;
        setRetained(false);
        setReady(false);
      }
    }

    if (reducedVisualMotion()) {
      settle();
      return;
    }

    const interrupted = animation.current;
    const from = interrupted || !open ? frame.getBoundingClientRect().height : entranceHeight;
    interrupted?.cancel();
    if (!open && from < 1) {
      settle();
      return;
    }

    frame.dataset.motion = open ? "opening" : "closing";
    // The track resolves against the natural height without a synchronous layout read on open.
    const keyframes = open
      ? [{ gridTemplateRows: `minmax(${from}px, 0fr)` }, { gridTemplateRows: `minmax(${from}px, 1fr)` }]
      : [{ height: `${from}px` }, { height: "0px" }];
    const next = frame.animate(
      keyframes,
      {
        duration: open ? 260 : 190,
        easing: open ? "cubic-bezier(.26,.48,.38,1)" : "cubic-bezier(.4,0,.45,1)",
        fill: "both",
      },
    );
    animation.current = next;
    next.onfinish = settle;
    reduced.addEventListener("change", settle);
    return () => {
      next.onfinish = null;
      reduced.removeEventListener("change", settle);
    };
  }, [open, ready]);

  if (!open && !retained) return null;

  return (
    <div ref={shell} className="zy-comp-motion" inert={!open}
      data-preparing={open && !ready || undefined}
      style={ready ? undefined : { height: entranceHeight }}
    >
      <div className="comp-expanded">
        {open && ready ? children : lastContent.current}
      </div>
    </div>
  );
}
