import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Coins } from "lucide-react";
import { allItems, byId, dataset, initialComps, splash, traitIcon, applyCatalogData, type Comp } from "./data";
import { CompChampionHover } from "./comp-champion-hover";
import { indexItemRecommendations, recommendItems } from "./item-recommendations.mjs";
import { Items, ItemTooltip } from "./TftPanels";
import "./comp-champion-popup.css";

type Anchor = { championId: string; compId: string; element: HTMLElement };
type ItemIndex = ReturnType<typeof indexItemRecommendations>;

function ChampionPopup({ anchor, id, index, cancelClose, scheduleClose, close }: {
  anchor: Anchor;
  id: string;
  index: ItemIndex;
  cancelClose: () => void;
  scheduleClose: () => void;
  close: () => void;
}) {
  const popup = useRef<HTMLElement>(null);
  const [placement, setPlacement] = useState<CSSProperties>({ visibility: "hidden" });

  useLayoutEffect(() => {
    if (!anchor.element.isConnected) { close(); return; }
    const bounds = anchor.element.getBoundingClientRect();
    const margin = 10;
    const gap = 7;
    const below = window.innerHeight - bounds.bottom - margin - gap;
    const above = bounds.top - margin - gap;
    const width = popup.current!.offsetWidth;
    const height = popup.current!.firstElementChild!.getBoundingClientRect().height + 2;
    const fromBelow = below >= height || below >= above;
    const maxHeight = Math.max(0, fromBelow ? below : above);
    setPlacement({
      left: Math.max(margin, Math.min(bounds.left, window.innerWidth - width - margin)),
      top: fromBelow ? bounds.bottom + gap : bounds.top - gap - Math.min(height, maxHeight),
      maxHeight,
    });
  }, [anchor, close, index]);

  useLayoutEffect(() => {
    const element = anchor.element;
    const before = element.getAttribute("aria-describedby");
    element.setAttribute("aria-describedby", before ? `${before} ${id}` : id);
    return () => {
      if (before) element.setAttribute("aria-describedby", before);
      else element.removeAttribute("aria-describedby");
    };
  }, [anchor, id]);

  useEffect(() => {
    const dismissOnScroll = (event: Event) => {
      if (event.target instanceof Node && popup.current?.contains(event.target)) return;
      close();
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener("scroll", dismissOnScroll, true);
    window.addEventListener("keydown", dismissOnEscape, true);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("scroll", dismissOnScroll, true);
      window.removeEventListener("keydown", dismissOnEscape, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [close]);

  return createPortal(
    <section ref={popup} className="comp-champion-popup" id={id} role="tooltip" style={placement}
      onPointerEnter={cancelClose} onPointerLeave={scheduleClose}>
      <ChampionPopupBody championId={anchor.championId} compId={anchor.compId} index={index} />
    </section>,
    document.body,
  );
}

function ChampionPopupBody({ championId, compId, index }: { championId: string; compId: string; index: ItemIndex }) {
  const champion = byId[championId];
  const { primary, alternatives, mode, itemRanking } = recommendItems(index, champion.id, compId);
  return <div className="comp-champion-popup-body">
        <header className="comp-champion-popup-hero" data-champion={champion.id} data-set={dataset.set}>
          <div className="comp-champion-popup-artwork" aria-hidden="true">
            <div className="comp-champion-popup-reflection">
              <img src={splash(champion.id)} alt="" />
              <img src={splash(champion.id)} alt="" />
            </div>
            <img className="comp-champion-popup-art" src={splash(champion.id)} alt="" />
          </div>
          <div className="comp-champion-popup-heading">
            <h3>{champion.name}</h3>
            <span className="comp-champion-popup-cost" aria-label={`Custa ${champion.cost} de ouro`}>
              <Coins size={13} aria-hidden />{champion.cost}
            </span>
          </div>
          <ul className="comp-champion-popup-traits">
            {champion.traits.map(trait => <li key={trait}><img src={traitIcon(trait)} alt="" />{trait}</li>)}
          </ul>
        </header>
        <div className="comp-champion-popup-builds">
          {dataset.set === 19 && itemRanking && primary.length > 0 ? (
            <div>
              <h4>Mais usados · {itemRanking.source}</h4>
              <Items ids={[...primary, ...alternatives].slice(0, 6).map((item:{id:string}) => item.id)} className="comp-champion-popup-items" />
            </div>
          ) : primary.length > 0 ? (
            <>
              <div>
                <h4>{mode === "statistics" ? "Conjunto recomendado" : itemRanking ? `Mais usados · ${itemRanking.source}` : "Itens dos guias"}</h4>
                <Items ids={primary.map((item:{id:string}) => item.id)} className="comp-champion-popup-items" />
              </div>
              {alternatives.length > 0 && <div>
                <h4>Alternativas</h4>
                <Items ids={alternatives.slice(0, 3).map((item:{id:string}) => item.id)} className="comp-champion-popup-items" />
              </div>}
            </>
          ) : <p>Sem itens recomendados para este campeão.</p>}
        </div>
      </div>;
}

function NativeChampionPopup({ championId, compId, token }: { championId: string; compId: string; token: number }) {
  const popup = useRef<HTMLElement>(null);
  const [index, setIndex] = useState<ItemIndex | null>(null);
  useEffect(() => {
    let cancelled = false;
    void window.zyon?.getState().then(state => {
      if (cancelled) return;
      applyCatalogData(state.seasonCatalog);
      setIndex(indexItemRecommendations(state.saved?.comps || initialComps, allItems, {
        ...dataset, championStatistics: state.championStatistics,
      }));
    });
    return () => { cancelled = true; };
  }, [compId]);
  useLayoutEffect(() => {
    const body = popup.current?.firstElementChild;
    if (!body || !index) return;
    const measure = () => void window.zyon?.itemTooltip({ type: "resize", token, height: Math.ceil(body.getBoundingClientRect().height) + 18 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    return () => observer.disconnect();
  }, [index, token]);
  if (!index || !byId[championId]) return null;
  return <section ref={popup} className="comp-champion-popup is-native" role="tooltip">
    <ChampionPopupBody championId={championId} compId={compId} index={index} />
  </section>;
}

export function NativeOverlayTooltip() {
  const [content, setContent] = useState<OverlayTooltipContent | null>(null);
  useEffect(() => {
    let receiving = true;
    let received = false;
    let loadVersion = 0;
    document.documentElement.classList.add("zy-item-tooltip-root");
    const unsubscribe = window.zyon?.onItemTooltip(value => {
      received = true;
      void load(value);
    });
    const load = async (value: OverlayTooltipContent | null) => {
      const version = ++loadVersion;
      if (value) {
        const state = await window.zyon?.getState();
        if (!receiving || version !== loadVersion) return;
        applyCatalogData(state?.seasonCatalog);
      }
      if (receiving) setContent(value);
    };
    void window.zyon?.itemTooltip({ type: "get" }).then(value => {
      if (receiving && !received) void load(value);
    });
    return () => {
      receiving = false;
      unsubscribe?.();
      document.documentElement.classList.remove("zy-item-tooltip-root");
    };
  }, []);
  if (!content) return null;
  if (content.kind === "champion") return <NativeChampionPopup championId={content.id} compId={content.compId} token={content.token} />;
  return <ItemTooltip key={content.token} id={content.id} x={164} y={0} standaloneToken={content.token} />;
}

export function CompChampionPopupProvider({ children, comps, statistics, scope }: {
  children: ReactNode;
  comps: Comp[];
  statistics?: NonNullable<Parameters<typeof indexItemRecommendations>[2]>["championStatistics"];
  scope: string | null;
}) {
  const id = useId();
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const index = useMemo(() => indexItemRecommendations(comps, allItems, { ...dataset, championStatistics: statistics }), [comps, statistics]);
  const cancelClose = useCallback(() => clearTimeout(timer.current), []);
  const close = useCallback(() => { cancelClose(); setAnchor(null); }, [cancelClose]);
  const scheduleClose = useCallback(() => {
    cancelClose();
    timer.current = setTimeout(close, 180);
  }, [cancelClose, close]);
  useLayoutEffect(close, [scope, close]);
  useEffect(() => cancelClose, [cancelClose]);

  const trigger = useCallback((championId: string, compId: string, focusable = true) => {
    const open = (element: HTMLElement) => {
      cancelClose();
      setAnchor(current => current?.element === element ? current : { championId, compId, element });
    };
    return {
      tabIndex: focusable ? 0 : undefined,
      "data-comp-champion-trigger": championId,
      onPointerEnter: (event: React.PointerEvent<HTMLElement>) => {
        if (event.pointerType === "mouse") open(event.currentTarget);
      },
      onPointerLeave: scheduleClose,
      onFocus: focusable ? (event: React.FocusEvent<HTMLElement>) => {
        const element = event.currentTarget;
        // The browser may scroll a newly focused portrait into view first.
        requestAnimationFrame(() => {
          if (document.activeElement === element) open(element);
        });
      } : undefined,
      onBlur: focusable ? close : undefined,
    };
  }, [cancelClose, scheduleClose, close]);

  return <CompChampionHover.Provider value={scope ? trigger : null}>
    {children}
    {scope && anchor && <ChampionPopup key={anchor.championId} anchor={anchor} id={id} index={index}
      cancelClose={cancelClose} scheduleClose={scheduleClose} close={close} />}
  </CompChampionHover.Provider>;
}
