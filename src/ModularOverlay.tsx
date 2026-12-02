import { reducedVisualMotion } from "./graphics-preferences";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  GripVertical,
  Layers3,
  Search,
  Users,
  X,
  Eye,
  Star,
  Minimize2,
  Maximize2,
} from "lucide-react";
import { BrandMark } from "./Brand";
import { OverlayChampions } from "./OverlayChampions";
import { SocialPanel } from "./SocialPanel";
import { CompTierBadge } from "./CompTier";
import { byId, portrait } from "./data";
import { Items, equipmentFor } from "./TftPanels";
import { OverlayCompDetails } from "./OverlayCompDetails";

const destinations = [
  { id: "comp", label: "Comp", Icon: Layers3 },
  { id: "champions", label: "Campeões", Icon: Search },
  { id: "duo", label: "Dupla", Icon: Users },
  { id: "status", label: "Leitura e partida", Icon: Activity },
] as const;
function action(type: string, panel?: string) {
  return window.zyon?.overlayAction({ type, panel } as any);
}
function showChampionTooltip(id: string, portrait: HTMLElement) {
  const bounds = portrait.getBoundingClientRect();
  void window.zyon?.itemTooltip({ type: "show", kind: "champion", id, x: bounds.left + bounds.width / 2 });
}
function hideChampionTooltip(id?: string) {
  void window.zyon?.itemTooltip({ type: "hide", kind: "champion", id });
}
export function OverlayLauncher({state,renderGuide}:{state:any;renderGuide:(state:any)=>ReactNode}) {
  const companion = useRef<HTMLElement>(null);
  useLayoutEffect(() => window.zyon?.onLauncherPointer?.(inside => {
    companion.current?.toggleAttribute("data-native-hover", inside);
  }), []);
  const comp = state?.guideComp;
  const collapsed = state?.overlayLayout?.summaryCollapsed;
  const activePanel = state?.overlayLayout?.activePanel;
  useEffect(() => {
    const dismiss = () => hideChampionTooltip();
    window.addEventListener("blur", dismiss);
    return () => {
      dismiss();
      window.removeEventListener("blur", dismiss);
    };
  }, [comp?.id, collapsed, activePanel]);
  const [retainedPanel,setRetainedPanel] = useState<string|null>(null);
  const [retainedSummary,setRetainedSummary] = useState(false);
  useEffect(()=>{
    if(!collapsed)setRetainedSummary(true);
    const resize=()=>{if(collapsed&&innerHeight<=43)setRetainedSummary(false);};
    resize();
    window.addEventListener('resize',resize);
    return()=>window.removeEventListener('resize',resize);
  },[collapsed]);
  useEffect(()=>{
    if(activePanel)setRetainedPanel(activePanel);
    const resize=()=>{if(!activePanel&&innerHeight<=(comp&&!collapsed?196:42)+1)setRetainedPanel(null);};
    resize();
    window.addEventListener('resize',resize);
    return()=>window.removeEventListener('resize',resize);
  },[activePanel,comp,collapsed]);
  useLayoutEffect(()=>{
    void window.zyon?.overlayAction({type:'layoutReady',reducedMotion:reducedVisualMotion()});
  },[activePanel,comp?.champions?.length,collapsed]);
  const shownPanel=activePanel||retainedPanel;
  return (
    <section ref={companion} className="zy-companion zy-integrated" data-expanded={!!comp && !collapsed} data-open={!!shownPanel} data-menu-open={!!shownPanel} data-has-comp={!!comp}>
    <nav className="zy-launcher" aria-label="Ferramentas Zyon TFT">
      <span className="zy-launcher-grip" title="Arraste para mover">
        <GripVertical size={12} />
      </span>
      <div className="zy-launcher-tools">
        {destinations.map(({ id, label, Icon }) => (
          <button
            key={id}
            title={label}
            aria-label={`Abrir ${label}`}
            aria-pressed={activePanel === id}
            onClick={() => void action("toggle", id)}
          >
            <Icon size={21} />
          </button>
        ))}
      </div>
      <button className="zy-summary-toggle" aria-label={collapsed?'Expandir overlay':'Minimizar overlay'} title={collapsed?'Expandir overlay':'Minimizar overlay'} aria-expanded={!collapsed} onClick={()=>void action('summaryToggle')}>{collapsed?<Maximize2 size={17}/>:<Minimize2 size={17}/>}</button>
    </nav>
    <div className="zy-integrated-content" data-open={!!shownPanel} inert={!activePanel}>
      {shownPanel && <ModularPanel state={state} panel={shownPanel} renderGuide={renderGuide} />}
    </div>
    {comp && (!collapsed || retainedSummary) && <section className="zy-companion-summary" aria-label="Resumo da composição">
      <header className="zy-summary-identity"><CompTierBadge comp={comp} /><strong title={comp.name}>{comp.name}</strong><span>{comp.style}</span></header>
      <div className="zy-summary-roster" style={{gridTemplateColumns:`repeat(${comp.champions.length}, minmax(0, 1fr))`}} aria-label="Equipe completa">
        {comp.champions.map((id:string) => <div className="zy-summary-unit" key={id}>
          {comp.stars?.[id] === 3 && <span className="zy-summary-stars" aria-label="Meta de três estrelas">{[0,1,2].map(index => <Star key={index} size={9} fill="currentColor"/>)}</span>}
          <div className={`zy-summary-frame cost-${byId[id]?.cost || 1}`}
            tabIndex={0}
            onPointerEnter={event => {
              if (event.pointerType === "mouse") showChampionTooltip(id, event.currentTarget);
            }}
            onPointerLeave={() => hideChampionTooltip(id)}
            onFocus={event => showChampionTooltip(id, event.currentTarget)}
            onBlur={() => hideChampionTooltip(id)}
            onKeyDown={event => {
              if (event.key !== "Escape") return;
              event.preventDefault();
              hideChampionTooltip(id);
            }}
          >
            <img className="zy-summary-portrait" src={portrait(id)} alt={byId[id]?.name || id} draggable={false}/>
          </div>
          <Items ids={equipmentFor(comp,id)} className="zy-summary-items" compact/>
          <span className="zy-summary-unit-name">{byId[id]?.name || id}</span>
        </div>)}
      </div>
      <footer className="zy-summary-actions">
        <button onClick={() => void action("details")}><Eye size={15}/>Ver detalhes</button>
        <button onClick={() => void action("library")}><Layers3 size={15}/>Ver comps</button>
      </footer>
    </section>}
    </section>
  );
}


function ModularPanel({
  state,
  panel,
  renderGuide,
}: {
  state: any;
  panel: string;
  renderGuide: (state: any) => ReactNode;
}) {
  const destination = destinations.find((item) => item.id === panel);
  const [error, setError] = useState("");
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented)
        void action("close", panel);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [panel]);
  if (!destination) return null;
  const guideState = {
    ...state,
    gameSession: {
      ...state.gameSession,
      collapsed: false,
      shopOnly: false,
      tab: panel === "status" ? "match" : "team",
    },
  };
  return (
    <section
      className="zy-task-panel"
      data-panel={panel}
      aria-label={destination.label}
    >
      <header className="zy-task-heading">
        <span className="zy-task-title">
          <BrandMark />
          <strong>{destination.label}</strong>
        </span>
        <div>
          <button
            aria-label="Fechar painel"
            title="Fechar · Esc"
            onClick={() => void action("close", panel)}
          >
            <X size={18} />
          </button>
        </div>
      </header>
      {error && (
        <p role="alert" className="zy-task-error">
          {error}
        </p>
      )}
      <div className="zy-task-body">
        {panel === "comp" ? <OverlayCompDetails state={state} renderGuide={renderGuide}/> : panel === "champions" ? (
          <OverlayChampions state={state} />
        ) : panel === "duo" ? (
          <div className="zy-duo-surface"><SocialPanel native gameState={state} /></div>
        ) : (
          <>
            {panel === "status" && (
              <div className="zy-reader-task">
                <h2>
                  {state.readerError
                    ? "Leitura interrompida"
                    : state.readerActive
                      ? "Leitura em andamento"
                      : "OCR pausado"}
                </h2>
                <p>
                  {state.readerError ||
                    "Nível, ouro e compras vêm da leitura do jogo. Abrir um painel não muda suas cópias."}
                </p>
                <p className="zy-shop-legend" aria-label="Legenda das bandeirinhas da loja">
                  <span><i data-kind="buy" />Para você</span>
                  <span><i data-kind="send" />Para a dupla</span>
                  <span><i data-kind="shared" />Para ambos</span>
                </p>
                <button
                  className="zy-task-button"
                  onClick={async () => {
                    try {
                      await window.zyon?.setReader(!state.readerActive);
                      setError("");
                    } catch {
                      setError(
                        "Não foi possível alterar a leitura. Tente novamente.",
                      );
                    }
                  }}
                >
                  {state.readerActive ? "Pausar leitura" : "Iniciar leitura"}
                </button>
              </div>
            )}
            {(panel !== "status" || state.guideComp) && (
              <div className="zy-embedded-guide">{renderGuide(guideState)}</div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
