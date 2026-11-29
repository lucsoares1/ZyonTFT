import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ElementType,
  type ReactNode,
} from "react";
import { ChevronDown, Minus, Monitor, Plus, ShieldCheck, CircleHelp, Settings2, Users, X, Layers3, LayoutGrid, Swords } from "lucide-react";
import { BrandMark } from "./Brand";
import { graphicsMode, reducedVisualMotion } from "./graphics-preferences";

const SCRAMBLE_CHARS = "!<>-_\\/[]{}—=+*^?#";

function prefersReducedMotion(): boolean {
  return graphicsMode() !== "quality" || reducedVisualMotion();
}

/**
 * Glitch-pop text reveal inspired by absol.lol's stepped pixel-tear headings.
 * Plays on mount and whenever `triggerKey` changes, respecting reduced motion.
 */
export function GlitchRevealText({
  text,
  triggerKey,
  as: Tag = "h1",
  className = "",
}: {
  text: string;
  triggerKey?: string | number;
  as?: ElementType;
  className?: string;
}) {
  const [phase, setPhase] = useState<"idle" | "glitching">("glitching");
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setDisplay(text);
      setPhase("idle");
      return;
    }

    setPhase("glitching");
    let frame = 0;
    const totalFrames = 14;
    const interval = window.setInterval(() => {
      frame += 1;
      const progress = frame / totalFrames;
      const lockedCount = Math.floor(progress * text.length);
      let next = "";
      for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        if (ch === " " || i < lockedCount) {
          next += ch;
        } else if (i < lockedCount + 4) {
          next += SCRAMBLE_CHARS[(frame + i * 3) % SCRAMBLE_CHARS.length];
        } else {
          next += ch;
        }
      }
      setDisplay(next);
      if (frame >= totalFrames) {
        window.clearInterval(interval);
        setDisplay(text);
        setPhase("idle");
      }
    }, 34);

    return () => window.clearInterval(interval);
  }, [text, triggerKey]);

  return (
    <Tag
      className={`zy-glitch-text ${phase === "glitching" ? "is-glitching" : ""} ${className}`}
      data-text={text}
      aria-label={text}
    >
      {display}
    </Tag>
  );
}

/**
 * Reusable character-scramble hook for nav links and chamfered clip buttons.
 */
export function useScrambleLabel(label: string) {
  const [text, setText] = useState(label);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setText(label);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [label]);

  function start() {
    if (prefersReducedMotion() || !label) return;
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    let step = 0;
    const total = Math.max(8, Math.min(16, label.length + 4));
    timerRef.current = window.setInterval(() => {
      step += 1;
      const revealed = Math.floor((step / total) * label.length);
      let next = "";
      for (let i = 0; i < label.length; i += 1) {
        if (label[i] === " " || i < revealed) next += label[i];
        else next += SCRAMBLE_CHARS[(step + i * 5) % SCRAMBLE_CHARS.length];
      }
      setText(next);
      if (step >= total && timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
        setText(label);
      }
    }, 28);
  }

  function reset() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setText(label);
  }

  return { text, start, reset };
}

/**
 * High-contrast chamfered button with absol.lol center-slit clip-wipe + character scramble.
 */
export function ScrambleClipButton({
  label,
  icon,
  variant = "lime",
  className = "",
  onMouseEnter,
  onMouseLeave,
  children,
  ...rest
}: {
  label: string;
  icon?: ReactNode;
  variant?: "lime" | "crimson" | "dark";
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const { text, start, reset } = useScrambleLabel(label);

  return (
    <button
      {...rest}
      className={`zy-clip-btn zy-clip-btn--${variant} ${className}`}
      onMouseEnter={(e) => {
        start();
        onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        reset();
        onMouseLeave?.(e);
      }}
    >
      <span className="zy-clip-btn__base">
        {icon}
        <span>{label}</span>
        {children}
      </span>
      <span className="zy-clip-btn__hover" aria-hidden="true">
        <span className="zy-clip-btn__hover-inner">
          {icon}
          <span>{text}</span>
          {children}
        </span>
      </span>
    </button>
  );
}

/**
 * [ ■ LABEL ] eyebrow with absol.lol 2x2 pixel-walker loader square.
 */
export function EyebrowLoader({
  label,
  accent = "crimson",
}: {
  label: string;
  accent?: "crimson" | "lime";
}) {
  return (
    <span className={`zy-eyebrow zy-eyebrow--${accent}`}>
      <span className="zy-eyebrow__bracket">[</span>
      <span className="zy-eyebrow__walker" aria-hidden="true" />
      <span className="zy-eyebrow__text">{label}</span>
      <span className="zy-eyebrow__bracket">]</span>
    </span>
  );
}

type NavItem = {
  id: string;
  label: string;
  badge?: number;
};

function AbsolNavLink({
  item,
  active,
  onSelect,
}: {
  item: NavItem;
  active: boolean;
  onSelect: (id: string) => void;
}) {
  const { text, start, reset } = useScrambleLabel(item.label.toUpperCase());
  const revealedLen = Math.max(0, text.length - 4);
  return (
    <button
      type="button"
      className={`zy-absol-nav__link ${active ? "is-active" : ""}`}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
      onClick={() => onSelect(item.id)}
      onMouseEnter={start}
      onMouseLeave={reset}
      onFocus={start}
      onBlur={reset}
    >
      <span className="zy-absol-nav__link-label">
        <span>{text.slice(0, revealedLen)}</span>
        <span className="zy-absol-nav__link-tail">{text.slice(revealedLen)}</span>
      </span>
      {item.badge ? (
        <b className="zy-absol-nav__badge">{item.badge}</b>
      ) : active ? (
        <span className="zy-absol-nav__dot" aria-hidden="true" />
      ) : null}
    </button>
  );
}

const primaryNavItems = (duoNotices: number): NavItem[] => [
  { id: "comps", label: "Composições" },
  { id: "planner", label: "Planejador" },
  { id: "champions", label: "Banco de dados" },
  { id: "duo", label: "Duplas Dinâmicas", badge: duoNotices || undefined },
  { id: "sources", label: "Fontes e dados" },
  { id: "help", label: "Como funciona" },
  { id: "overlay", label: "Preferências" },
  { id: "account", label: "Minha conta" },
];

export function AbsolTopBar({
  tab,
  onSelectTab,
  pageTitle,
  setLabel,
  patchLabel,
  seasonPreview,
  onSeasonPreview,
  duoPartner,
  duoConnected,
  duoNotices,
  overlayOn,
  onToggleOverlay,
  appVersion,
  profileName,
  onMinimize,
  onClose,
}: {
  tab: string;
  onSelectTab: (id: string) => void;
  pageTitle: string;
  setLabel: string;
  patchLabel: string;
  seasonPreview: boolean;
  onSeasonPreview: (preview: boolean) => void;
  duoPartner?: string | null;
  duoConnected: boolean;
  duoNotices: number;
  overlayOn: boolean;
  onToggleOverlay: () => void;
  appVersion: string;
  profileName?: string | null;
  onMinimize: () => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const navRef = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const duoStatus = duoConnected && duoPartner ? `Com ${duoPartner}` : "Pronto para conectar";
  const accountLabel = profileName || "Conta Zyon";

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus({ preventScroll: true });
      }
    }
    function onPointer(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  function pick(id: string) {
    onSelectTab(id);
    setOpen(false);
    menuButton.current?.focus({ preventScroll: true });
  }

  function pickSeason(preview: boolean) {
    onSeasonPreview(preview);
    setOpen(false);
    menuButton.current?.focus({ preventScroll: true });
  }

  const quickTabs = [
    { id: "comps", label: "Comps", Icon: Layers3 },
    { id: "planner", label: "Planejar", Icon: LayoutGrid },
    { id: "champions", label: "Dados", Icon: Swords },
    { id: "duo", label: "Dupla", Icon: Users, badge: duoNotices },
  ];

  return (
    <header className="zy-top-chrome">
      <div className="zy-top-left">
        <div className="zy-quick-rail" role="navigation" aria-label="Navegação rápida">
          {quickTabs.map(({ id, label, Icon, badge }) => (
            <button
              key={id}
              type="button"
              className={`zy-quick-pill ${tab === id ? "is-active" : ""}`}
              aria-label={label}
              aria-current={tab === id ? "page" : undefined}
              title={label}
              onClick={() => onSelectTab(id)}
            >
              <Icon size={14} />
              <span>{label}</span>
              {!!badge && <b className="zy-quick-badge">{badge}</b>}
            </button>
          ))}
        </div>
      </div>

      <div className={`zy-absol-nav ${open ? "is-open" : ""}`} ref={navRef}>
        <div className="zy-absol-nav__panel">
          <div className="zy-absol-nav__echo" aria-hidden="true" />
          <div className="zy-absol-nav__inner">
            <div className="zy-absol-nav__bar">
              <button
                type="button"
                className="zy-absol-nav__brand"
                ref={menuButton}
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls={drawerId}
                aria-label={open ? "Fechar menu principal" : "Abrir menu principal"}
              >
                <BrandMark />
                <span className="zy-absol-nav__wordmark">ZYON TFT</span>
                <span className="zy-absol-nav__current">
                  <ChevronDown size={11} />
                  {pageTitle}
                </span>
              </button>
              <button
                type="button"
                className="zy-absol-nav__toggle"
                aria-expanded={open}
                aria-controls={drawerId}
                aria-label={open ? "Fechar menu" : "Abrir menu"}
                onClick={() => setOpen((v) => !v)}
              >
                <span className="zy-absol-nav__bar-line is--top" />
                <span className="zy-absol-nav__bar-line is--btm" />
              </button>
            </div>

            <nav id={drawerId} className="zy-absol-nav__drawer" aria-label="Menu principal" aria-hidden={!open} inert={!open}>
              <div className="zy-absol-nav__drawer-content">
                <div className="zy-absol-nav__links">
                  {primaryNavItems(duoNotices).map((item) => (
                    <AbsolNavLink
                      key={item.id}
                      item={item}
                      active={tab === item.id}
                      onSelect={pick}
                    />
                  ))}
                </div>
                <div className="zy-absol-nav__divider" />
                <div className="zy-absol-nav__meta">
                  <div>
                    <small>TEMPORADA</small>
                    <div className="zy-season-switch" role="group" aria-label="Temporada">
                      <button type="button" aria-pressed={!seasonPreview} onClick={() => pickSeason(false)}>Set {setLabel}</button>
                      <button type="button" aria-pressed={seasonPreview} onClick={() => pickSeason(true)}>Set 19 <small>PBE</small></button>
                    </div>
                    <span>{seasonPreview ? "Prismatic Tour" : `Patch ${patchLabel}`}</span>
                  </div>
                  <div>
                    <small>MODO DUPLA</small>
                    <strong title={duoStatus}>{duoStatus}</strong>
                    <span title={accountLabel}>{accountLabel}</span>
                  </div>
                </div>
              </div>
            </nav>
          </div>
        </div>
      </div>

      <div className="zy-top-right">
        <button
          type="button"
          className={`zy-duo-status-pill ${duoConnected ? "is-connected" : ""}`}
          onClick={() => onSelectTab("duo")}
          title={duoConnected ? `Dupla ativa com ${duoPartner}` : "Abrir Duplas Dinâmicas"}
        >
          <span className="zy-duo-dot" />
          <span>{duoConnected ? `Dupla: ${duoPartner}` : "Modo Dupla"}</span>
        </button>

        <ScrambleClipButton
          type="button"
          variant={overlayOn ? "crimson" : "lime"}
          label={overlayOn ? "Overlay ativo" : "Ativar overlay"}
          icon={<Monitor size={14} />}
          onClick={onToggleOverlay}
          className={`zy-top-overlay-btn ${overlayOn ? "is-on" : ""}`}
        />

        <div className="zy-window-controls">
          <span className="zy-version-tag">v{appVersion}</span>
          <button
            type="button"
            aria-label="Minimizar"
            onClick={onMinimize}
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            className="is-close"
            aria-label="Fechar"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}
