import { LibraryFilter } from "./LibraryFilter";
import { Set19Frame } from "./Set19Frame";
import { bindPersonalComps, isPersonalComp } from "./personal-comps.mjs";
import { usePersonalComps } from "./usePersonalComps";
import { CompFace } from "./ZyonPieces";
import { CompChampionPopupProvider, NativeOverlayTooltip } from "./CompChampionPopup";
import {SettingsLayout} from './SettingsLayout';
import { GraphicsSettings } from "./GraphicsSettings";
import { applyGraphicsPreferences, normalizeGraphicsMode, reducedVisualMotion, type GraphicsMode } from "./graphics-preferences";
import { AbsolTopBar, EyebrowLoader, GlitchRevealText } from "./AbsolMotion";
import { TacticalPixelBg } from "./TacticalPixelBg";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { version as appVersion } from "../package.json";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  Crosshair,
  ExternalLink,
  Grip,
  Layers3,
  LayoutGrid,
  Minus,
  Monitor,
  Plus,
  RotateCw,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Target,
  Users,
  Trash2,
  X,
} from "lucide-react";
import {
  byId,
  champions,
  initialComps,
  portrait,
  splash,
  type Comp,
  dataset,
} from "./data";
import { migrateSaved } from "./preferences.mjs";
import { mergePivot } from "./pivot-catalog.mjs";
import { pivotSnapshot } from "./data";
import { sourceLogos } from "./source-logos";
import { PivotTiersContext, PivotAugmentContext } from "./PivotGuide";
import {augmentCatalog} from './comp-augments.mjs';
import { TierBadge, CompTierBadge } from "./CompTier";
import { buildCompSections, tierSections, compTier } from "./comp-tiers.mjs";
import { matchShop, recognizeNames, mergeOverlaySnapshot, mergeShopUpdate, shopCardRect } from "./shop.mjs";
import ScreenshotProof from "./ScreenshotProof";
import { Planner, Database, PlanAside, PreparationAside, TraitStrip } from "./Workspace";
import { moveUnit, boardPositions, personalizePlan } from "./planning.mjs";
import { BoardPanel, UnitStrip, Items, equipmentFor } from "./TftPanels";
import { CompGuide, guideTabs, type GuideTab } from "./CompGuide";
import { CompDetailsMotion } from "./CompDetailsMotion";

import {
  DEFAULT_LEVEL_CONTEXT,
  planForLevel,
  type LevelContext,
} from "./level-planner.mjs";
import GameGuide from "./GameGuide";
import { ShopMedal } from "./ShopMedal";
import { BrandMark } from "./Brand";
import {PlanNavigation} from "./PlanNavigation";
import {SourcesPanel} from "./SourcesPanel";
import {CompPerformance,CompactAugments} from './CompPerformance';
import {SidebarComp} from "./SidebarComp";
import {SocialPanel,useSocial} from './SocialPanel';
import {SocialNotifications} from './SocialNotifications';
import {AccountGate,AccountProfile} from './AccountGate';
import {effectiveComp,partnerNeeds,ownShoppingWishes} from './duo-plans.mjs';
import {UpdateProvider,UpdatesSettings,UpdateIndicator} from './Updates';
import {ShopCalibration} from './ShopCalibration';

type Slot = string | null | { id: string | null; confidence: number };
type Rect = { x: number; y: number; width: number; height: number };
type Saved = {
  version: 2;
  personalCompOwner?: string;
  dataRevision: string;
  comps: Comp[];
  active: string;
  pinned: string | null;
  selected: string[];
  opacity: number;
  graphicsMode: GraphicsMode;
  customCursor: boolean;
  rect: Rect;
  cardRect?: Rect | null;
  displayId: number | null;
  source: "demo" | "ocr";
  compact: boolean;
  checklists: Record<string, string[]>;
  levelContexts: Record<string, LevelContext>;
  levelRect?: Rect | null;
  overlayPlans: Record<string,any>;
};
const defaults: Saved = {
  version: 2,
  dataRevision: dataset.revision,
  comps: initialComps,
  active: initialComps[0].id,
  pinned: initialComps[0].id,
  selected: initialComps[0].champions,
  opacity: 92,
  graphicsMode: "quality",
  customCursor: true,
  rect: { x: 0.2295, y: 0.858, width: 0.53, height: 0.139 },
  displayId: null,
  source: "demo",
  compact: false,
  checklists: {},
  levelContexts: {},
  overlayPlans: {},
};
function loadSaved(): Saved {
  try {
    const value = JSON.parse(localStorage.getItem("zyon:v1") || "null");
    return migrateSaved(value, defaults, champions, dataset.revision) as Saved;
  } catch {
    /* Start with defaults when local data is invalid. */
  }
  return defaults;
}
function Unit({
  id,
  small = false,
  selected = false,
  onClick,
}: {
  id: string;
  small?: boolean;
  selected?: boolean;
  onClick?: () => void;
}) {
  const c = byId[id];
  return (
    <button
      type="button"
      className={`unit ${small ? "unit-small" : ""} ${selected ? "unit-selected" : ""}`}
      onClick={onClick}
      title={`${c.name} · ${c.role}`}
      aria-label={c.name}
      aria-pressed={onClick ? selected : undefined}
      style={{ "--unit-color": costColor(c.cost) } as React.CSSProperties}
    >
      <img src={portrait(id)} alt="" />
      <span className="unit-name">{c.name}</span>
      <span className="unit-cost">{c.cost}</span>
      {selected && (
        <span className="unit-tick">
          <Check size={10} />
        </span>
      )}
    </button>
  );
}
function costColor(cost: number) {
  return (
    ["", "#989f99", "#7cab8c", "#79a8c5", "#b69bc7", "#d4b66d"][cost] ||
    "#9fa9a3"
  );
}
function Badge({
  matched,
  preview = false,
  label = "Na sua comp",
  kind = "core",
  priority = 0,
}: {
  matched: boolean;
  preview?: boolean;
  label?: string;
  kind?: "buy" | "reserve" | "core" | "send" | "shared" | "trait";
  priority?: number;
}) {
  return matched ? (
    <ShopMedal label={label} kind={kind} preview={preview} priority={priority} />
  ) : null;
}

function Overlay() {
  const [state, setState] = useState<any>(null);
  const [clock,setClock]=useState(Date.now());
  useEffect(()=>{const t=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(t);},[]);
  useEffect(() => {
    document.body.classList.add("overlay-body");
    document.documentElement.classList.add("overlay-root");
    const accept=(next:any)=>setState((previous:any)=>mergeOverlaySnapshot(previous,next));
    window.zyon?.getState().then(accept);
    const offState=window.zyon?.onState(accept);
    const offShop=window.zyon?.onShop(next=>setState((previous:any)=>mergeShopUpdate(previous,next)));
    return ()=>{offState?.();offShop?.();};
  }, []);
  const livePlan = useMemo(()=>
    state?.guideComp && state?.pinned
      ? planForLevel(state.guideComp, byId, state.gameSession?.context)
      : null,[state?.guideComp,state?.pinned,state?.gameSession?.context]);
  const ownWishes=useMemo(()=>state
    ? ownShoppingWishes(state.guideComp,state.overlayPlans?.[state.pinned],state.gameSession,byId,state.shopTargets)
    : [],[state?.pinned,state?.guideComp,state?.overlayPlans,state?.gameSession?.context,state?.shopTargets]);
  if (!state) return null;
  const priority = livePlan?.search || [];
  const reserve = livePlan?.reserve || [];
  const sendNeeds=partnerNeeds(state.social,state.gameSession,clock);
  const send=sendNeeds.map((w:any)=>w.id);
  const own=ownWishes.map(w=>w.id);
  const traitWishes=new Set(ownWishes.filter(w=>w.reason==='trait').map(w=>w.id));
  const requestWishes=new Set(ownWishes.filter(w=>w.reason==='request').map(w=>w.id));
  const matches = matchShop(
    state.slots || [],
    [...new Set([...own,...send])],
  );
  const rect = state.shopRect || state.rect;
  return (
    <div className="native-overlay">
      {matches.map((slot: any) => {
        const frameCard=shopCardRect(state.shopRect,state.shopCards,slot.index);
        const card=frameCard || {x:rect.x+rect.width*slot.index/5+rect.width/5*.025,y:rect.y,width:rect.width/5*.94,height:rect.height};
        const request=sendNeeds.find((w:any)=>w.id===slot.id);
        const requestPriority=0;
        const kind=request?own.includes(slot.id)?'shared':'send':traitWishes.has(slot.id)?'trait':priority.includes(slot.id)||requestWishes.has(slot.id)?'buy':reserve.includes(slot.id)?'reserve':'core';
        return (
        <div
          className="native-slot"
          key={slot.index}
          data-highlighted={slot.highlighted || undefined}
          data-kind={kind}
          data-priority={requestPriority}
          style={{
            left: `${card.x * 100}%`,
            top: `${card.y * 100}%`,
            width: `${card.width * 100}%`,
            height: `${card.height * 100}%`,
            '--medal-size': `clamp(16px, ${card.width * 100 * .14}vw, 34px)`,
            '--medal-font': `clamp(7px, ${card.width * 100 * .045}vw, 10px)`,
          } as React.CSSProperties}
        >
          <Badge
            key={`${slot.id ?? ''}:${kind}`}
            matched={slot.highlighted}
            priority={requestPriority}
            kind={kind}
            label={
              request?`${own.includes(slot.id)?'Você e sua dupla querem':'Enviar para'} ${state.social?.partner?.display_name||'sua dupla'}`:traitWishes.has(slot.id)?`Sinergia: ${(byId[slot.id]?.traits||[]).filter(t=>state.overlayPlans?.[state.pinned]?.traits?.includes(t)).join(', ')}`:priority.includes(slot.id)||requestWishes.has(slot.id)
                ? "Comprar agora"
                : reserve.includes(slot.id)
                  ? "Guardar p/ transição"
                  : "Na sua comp"
            }
          />
        </div>
      );})}
    </div>
  );
}

export default function App() {
  if (new URLSearchParams(location.search).get("view") === "screenshot")
    return <ScreenshotProof />;
  if (new URLSearchParams(location.search).get("view") === "overlay")
    return <Overlay />;
  if (new URLSearchParams(location.search).get("view") === "item-tooltip") return <NativeOverlayTooltip/>;
  if (new URLSearchParams(location.search).get("view") === "launcher") return <GameGuide launcher/>;
  if (["guide","panel"].includes(new URLSearchParams(location.search).get("view")||""))
    return <GameGuide />;
  return <UpdateProvider><AccountGate><Workbench /></AccountGate></UpdateProvider>;
}
const LibraryCompSummary = memo(function LibraryCompSummary({
  comp, expanded, pinned, lazyRoster, onToggle, onPin, onAugments, onDelete,
}: {
  comp: Comp;
  expanded: boolean;
  pinned: boolean;
  lazyRoster: boolean;
  onToggle: (id: string, open: boolean) => void;
  onPin: (comp: Comp) => void;
  onAugments: (id: string) => void;
  onDelete?: (comp: Comp) => void;
}) {
  return (
    <div className="comp-row-summary">
      <CompFace comp={comp} expanded={expanded} pinned={pinned} lazyRoster={lazyRoster}
        onOpen={() => onToggle(comp.id, !expanded)}
        onPin={() => onPin(comp)}
        onAugments={() => onAugments(comp.id)}
        onDelete={onDelete ? () => onDelete(comp) : undefined}>
        <div className="comp-row-decision"><CompPerformance comp={comp} /></div>
      </CompFace>
    </div>
  );
});

function Workbench() {
  const social=useSocial();
  const [saved, setSaved] = useState<Saved>(loadSaved);
  const quality = normalizeGraphicsMode(saved.graphicsMode);
  const customCursor = saved.customCursor !== false;
  useLayoutEffect(() => applyGraphicsPreferences(quality, customCursor), [quality, customCursor]);
  const [tab, setTab] = useState("comps");
  const [seasonPreview, setSeasonPreview] = useState(false);
  const [previewPinnedId, setPreviewPinnedId] = useState<string | null>(null);
  const [previewVisited, setPreviewVisited] = useState(false);
  function selectSeason(preview: boolean) {
    if (preview) setPreviewVisited(true);
    setSeasonPreview(preview);
  }
  const [editProfileOnOpen, setEditProfileOnOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [styleFilter, setStyleFilter] = useState("Todas");
  const [tierFilter, setTierFilter] = useState("Todas");
  const [sourceFilter, setSourceFilter] = useState("Todas");
  const sourceOptions = [{value:"Todas",label:"Todas as fontes"}, ...[...new Set(saved.comps.flatMap(comp => comp.source?.name || []))].map(name => ({value:name,label:name,icon:sourceLogos[name]}))];
  const styleOptions = [
    { value: "Todas", label: "Todos os estilos" },
    ...[...new Set(saved.comps.map(comp => comp.style))].map(style => ({ value: style, label: style })),
  ];
  const tierOptions = [
    { value: "Todas", label: "Todos os tiers" },
    ...tierSections.filter(section => section.id !== "legacy" && saved.comps.some(comp => compTier(comp) === section.id))
      .map(section => ({ value: section.id, label: section.title })),
  ];
  const [libraryScope, setLibraryScope] = useState("all");
  const libraryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = libraryRef.current;
    if (!list || quality !== "quality") return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.parentElement?.toggleAttribute("data-border-visible", entry.isIntersecting);
      }
    });
    list.querySelectorAll(".comp-row-summary").forEach(summary => observer.observe(summary));
    return () => {
      observer.disconnect();
      list.querySelectorAll("[data-border-visible]").forEach(card => card.removeAttribute("data-border-visible"));
    };
  }, [quality, tab, saved.comps, saved.pinned, libraryScope, query, styleFilter, tierFilter, sourceFilter]);

  const [plannerFocus, setPlannerFocus] = useState<string>();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [overlay, setOverlay] = useState(false);
  const [reader, setReader] = useState(false);
  const [status, setStatus] = useState("Aguardando leitura");
  const [toast, setToast] = useState("");
  const [editor, setEditor] = useState(false);
  const [guideTab, setGuideTab] = useState<GuideTab>("overview");
  const [expanded, setExpanded] = useState(false);
  const followBuild = useRef(false);
  const [compSelectionRevision,setCompSelectionRevision]=useState(0);
  useEffect(() => {
    if (!followBuild.current || !expanded) return;
    const row = document.querySelector(".row-expanded");
    if (row) {
      row.scrollIntoView({ block: "start", behavior: "auto" });
      followBuild.current = false;
    }
  }, [saved.active, expanded, tierFilter, query, libraryScope, guideTab]);
  const [monitors, setMonitors] = useState<any[]>([]);
  const [hydrated, setHydrated] = useState(!window.zyon);
  const [removeCandidate, setRemoveCandidate] = useState<Comp | null>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (removeCandidate && !removeDialog.current?.open) removeDialog.current?.showModal();
  }, [removeCandidate]);
  const [catalogStatus, setCatalogStatus] = useState<any>({
    snapshot: pivotSnapshot,
    error: null,
  });
  const personal = usePersonalComps(social?.user?.id, hydrated, saved, setSaved, catalogStatus.snapshot.comps);
  const [catalogBusy, setCatalogBusy] = useState(false);
  const catalogAugments=useMemo(()=>augmentCatalog(catalogStatus.snapshot),[catalogStatus.snapshot]);
  function applyCatalog(result: any) {
    if (!result?.snapshot) return;
    setCatalogStatus(result);
    setSaved((prev) => {
      const comps = mergePivot(prev.comps, result.snapshot.comps) as Comp[];
      const pinned = comps.find((c) => c.id === prev.pinned);
      return {
        ...prev,
        comps,
        selected: pinned?.pivot ? pinned.champions : prev.selected,
      };
    });
  }
  async function refreshCatalog(force = false) {
    if (!window.zyon) return;
    setCatalogBusy(true);
    try {
      applyCatalog(await window.zyon.refreshCatalog(force));
    } catch {
      setCatalogStatus((prev: any) => ({
        ...prev,
        error:
          "Não foi possível atualizar. O catálogo salvo continua disponível.",
      }));
    } finally {
      setCatalogBusy(false);
    }
  }
  useEffect(() => {
    if (!hydrated || !window.zyon) return;
    window.zyon.getCatalog().then((result) => {
      applyCatalog(result);
      return refreshCatalog();
    });
    // The service enforces its six-hour cache. Check more often so a timer
    // just before expiry cannot postpone fresh data for another six hours.
    const timer=setInterval(()=>void refreshCatalog(),300000);
    return ()=>clearInterval(timer);
  }, [hydrated]);
  useEffect(
    () =>
      window.zyon?.onBuild(({id,revision,comp:canonical}) => {
        setCompSelectionRevision(revision);
        followBuild.current = true;
        setLibraryScope("all");
        setTierFilter("Todas");
        setQuery("");
        setStyleFilter("Todas");
        setExpanded(true);
        setSaved((prev) => {
          const build = canonical || prev.comps.find((c) => c.id === id);
          if (!build) return prev;
          return { ...prev, comps:canonical?prev.comps.map(value=>value.id===id?canonical:value):prev.comps, pinned: id, active: id, selected: effectiveComp(build,prev.overlayPlans?.[id],byId).champions };
        });
      }),
    [],
  );
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeBase =
    saved.comps.find((c) => c.id === saved.active) || saved.comps[0] || initialComps[0];
  const pinnedBase = saved.comps.find((c) => c.id === saved.pinned);
  const active=effectiveComp(activeBase,saved.overlayPlans?.[activeBase.id],byId) as Comp;
  const pinned=effectiveComp(pinnedBase,pinnedBase?saved.overlayPlans?.[pinnedBase.id]:null,byId) as Comp|undefined;
  const selected =
    active.id === saved.pinned ? saved.selected : active.champions;
  const matches = matchShop(
    slots,
    saved.pinned ? saved.selected : [],
  );
  const hits = matches.filter((s: any) => s.highlighted).length;
  const update = useCallback((value: Partial<Saved>) =>
    setSaved((prev) => ({ ...prev, ...value })), []);
  const toggleCompDetails = useCallback((id: string, open: boolean) => {
    setExpanded(open);
    if (!open) return;
    setSaved(previous => previous.active === id ? previous : { ...previous, active: id });
    setEditor(false);
    setGuideTab("overview");
  }, []);
  const openCompAugments = useCallback((id: string) => {
    update({ active: id });
    setExpanded(true);
    setEditor(false);
    setGuideTab("augments");
  }, [update]);
  useEffect(()=>window.zyon?.onPlan(({compId,edit})=>setSaved(prev=>{
    const overlayPlans={...prev.overlayPlans};if(edit)overlayPlans[compId]=edit;else delete overlayPlans[compId];
    return {...prev,overlayPlans,selected:prev.pinned===compId?(edit?.champions||prev.comps.find(c=>c.id===compId)?.champions||[]):prev.selected};
  })),[]);
  useEffect(()=>window.zyon?.onSocialOpen(()=>setTab('duo')),[]);
  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  }, []);
  async function saveGraphics(patch: Partial<Pick<Saved, "graphicsMode" | "customCursor">>) {
    if (!window.zyon?.saveGraphics) {
      update(patch);
      return;
    }
    try {
      const confirmed = await window.zyon.saveGraphics(patch);
      if (confirmed) {
        update(confirmed);
        return;
      }
    } catch { /* Report failure and retain the last saved settings. */ }
    notify("Não foi possível salvar as preferências gráficas.");
  }
  useEffect(() => {
    if (!window.zyon) return;
    window.zyon.getState().then((data) => {
      setCompSelectionRevision(data.compSelectionRevision||0);
      setPreviewPinnedId(data.set19Pinned || null);
      if (data?.saved)
        setSaved({
          ...migrateSaved(data.saved, defaults, champions, dataset.revision),
          ...data.graphicsPreferences,
          source: data.readerActive ? "ocr" : "demo",
        });
      else if (data?.graphicsPreferences)
        setSaved(previous => ({ ...previous, ...data.graphicsPreferences }));
      setOverlay(Boolean(data?.overlayArmed ?? data?.overlayVisible));
      setReader(Boolean(data?.readerActive));
      setHydrated(true);
    });
    window.zyon.displays().then(setMonitors);
    const stopOverlay = window.zyon.onOverlay(setOverlay);
    const stopPin = window.zyon.onState?.(state => setPreviewPinnedId(state.set19Pinned || null));
    return () => { stopOverlay?.(); stopPin?.(); };
  }, []);
  useEffect(() => {
    if (!hydrated || !personal.ready) return;
    try {
      localStorage.setItem("zyon:v1", JSON.stringify(saved));
    } catch {
      notify("Não foi possível salvar as preferências neste navegador.");
    }
    window.zyon?.publish({
      compSelectionRevision,
      saved,
      slots,
      selected: saved.selected,
      pinned: saved.pinned,
      compName: pinned?.name || "",
      comp: pinned ? { ...pinned, champions: saved.selected } : null,
      guideComp: pinned || null,
      baseGuideComp: pinnedBase || null,
      catalogTiers: catalogStatus.snapshot.tiers,
      championStatistics: (catalogStatus.snapshot as any).championStatistics || {},
      catalogAugments,
      opacity: saved.opacity,
      rect: saved.rect,
      cardRect: saved.cardRect,
      levelRect: saved.levelRect,
      displayId: saved.displayId,
      source: saved.source,
      compact: saved.compact,
    });
  }, [saved, hydrated, personal.ready, catalogStatus,compSelectionRevision]);
  useEffect(
    () =>
      window.zyon?.onDetection((data) => {
        if(data.matchEnded){
          setSlots([]);
          setStatus("Partida encerrada · aguardando a próxima partida");
          return;
        }
        if (data.error) {
          setStatus(data.error);
          setSlots([]);
          setReader(false);
          setSaved((prev) => ({ ...prev, source: "demo" }));
          return;
        }
        const recognized = recognizeNames(data.slots || [], champions);
        setSlots(recognized);
        setStatus(
          data.idle
            ? "Aguardando TFT em primeiro plano"
            : `${recognized.filter((s: any) => s.id).length}/5 reconhecidos · ${new Date().toLocaleTimeString("pt-BR")}`,
        );
      }),
    [],
  );
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );
  async function toggleOverlay() {
    if (!window.zyon) {
      notify("Abra o aplicativo desktop para exibir o overlay sobre o jogo.");
      return;
    }
    const enabled = await window.zyon.setOverlay(!overlay);
    setOverlay(enabled);
    if (enabled)
      notify(
        "Guia aberto. As marcações da loja aparecem quando a partida estiver em foco e confirmada pelo OCR.",
      );
  }
  useEffect(
    () =>
      window.zyon?.onReader((enabled) => {
        setReader(enabled);
        setSaved((prev) => ({ ...prev, source: enabled ? "ocr" : "demo" }));
        setSlots([]);
        setStatus(enabled ? "Iniciando OCR local…" : "Leitura pausada");
      }),
    [],
  );
  async function toggleReader() {
    if (!window.zyon) {
      notify("A leitura local está disponível no aplicativo Windows.");
      return;
    }
    const enabled = await window.zyon.setReader(!reader);
    setReader(enabled);
    if (enabled) {
      update({ source: "ocr" });
      setSlots([]);
      setStatus("Iniciando OCR local…");
    } else {
      update({ source: "demo" });
      setSlots([]);
      setStatus("Leitura pausada");
    }
  }
  const pin = useCallback(async (target: Comp) => {
    try {
      const native = await window.zyon?.getState();
      if (native?.set19Pinned) {
        const result = await window.zyon?.set19Pin?.(null);
        if (result?.pinned !== null) {
          notify(result?.error || "Não foi possível remover o guia PBE do overlay.");
          return;
        }
        const resolved = effectiveComp(target, saved.overlayPlans?.[target.id], byId) as Comp;
        update({ pinned: target.id, selected: resolved.champions });
        notify(`${target.name} fixada no overlay.`);
        return;
      }
    } catch {
      notify("Não foi possível atualizar o overlay.");
      return;
    }
    if (saved.pinned === target.id) {
      update({ pinned: null });
      notify("Comp desafixada. Os destaques da loja foram limpos.");
    } else {
      const resolved = effectiveComp(
        target,
        saved.overlayPlans?.[target.id],
        byId,
      ) as Comp;
      update({ pinned: target.id, selected: resolved.champions });
      notify(`${target.name} fixada no overlay.`);
    }
  }, [saved.pinned, saved.overlayPlans, update, notify]);
  function toggleChampion(id: string) {
    const current = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id];
    setSaved((prev) => ({
      ...prev,
      comps: prev.comps.map((c) =>
        c.id === active.id
          ? {
              ...c,
              champions: current,
              carry: current.includes(c.carry)
                ? c.carry
                : current[0] || initialComps[0].carry,
              source: undefined,
              style: "Personalizada",
            }
          : c,
      ),
      selected: prev.pinned === active.id ? current : prev.selected,
    }));
  }
  function createComp() {
    const id = `comp-${crypto.randomUUID()}`;
    setSaved((prev) => ({
      ...prev,
      active: id,
      comps: [
        {
          id,
          name: "Minha composição",
          subtitle: "Seu próximo plano começa aqui.",
          style: "Personalizada",
          champions: [],
          carry: initialComps[0].carry,
          color: "#bca778",
          description:
            "Selecione os campeões que você quer encontrar na loja. Depois, fixe a comp para ativar os destaques.",
        },
        ...prev.comps,
      ],
    }));
    setEditor(false);
    setExpanded(false);
    setPlannerFocus(undefined);
    setLibraryScope("all");
    setTierFilter("Todas");
    setStyleFilter("Todas");
    setQuery("");
    setTab("planner");
  }
  function removePersonalComp() {
    if (!removeCandidate) return;
    const { id } = removeCandidate;
    setSaved(prev => bindPersonalComps(prev, prev.personalCompOwner,
      prev.comps.filter(comp => isPersonalComp(comp) && comp.id !== id), catalogStatus.snapshot.comps) as Saved);
    if (saved.active === id) { setEditor(false); setExpanded(false); }
    removeDialog.current?.close();
    notify("Composição excluída.");
  }
  function editPlan(next: Comp) {
    next = personalizePlan(next) as Comp;
    if(window.zyon)void window.zyon.commitPlan(next).then(result=>{if(result?.error)notify(result.error);});
    setSaved((prev) => ({
      ...prev,
      pinned: next.id,
      comps: prev.comps.map((c) => (c.id === next.id ? next : c)),
      selected: next.champions,
    }));
  }
  function openPlanner(id?: string) {
    if (id && !active.champions.includes(id)) {
      const positions = boardPositions(active, byId) as Record<string, number>;
      const next = moveUnit(
        active,
        id,
        positions[id] ??
          Array.from({ length: 28 }, (_, i) => i).find(
            (p) => !Object.values(positions).includes(p),
          ) ??
          21,
        byId,
      );
      editPlan(next as Comp);
    }
    setPlannerFocus(id);
    setTab("planner");
  }
  const pageTitle: Record<string, string> = {
    comps: "Composições",
    planner: "Planejador de equipe",
    champions: "Banco de dados",
    overlay: "Preferências",
    duo: "Duplas Dinâmicas",
    account: "Minha conta",
    help: "Como funciona",
    sources: "Fontes e dados",
    preparation: "Preparação",
  };
  const matching = saved.comps.filter(
    (c) =>
      `${c.name} ${c.champions.map((id) => byId[id]?.name).join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (libraryScope === "personal" || styleFilter === "Todas" || c.style === styleFilter) &&
      (libraryScope === "personal" || sourceFilter === "Todas" || c.source?.name === sourceFilter) &&
      (libraryScope === "all" ||
        (libraryScope === "personal" ? isPersonalComp(c) : c.id === saved.pinned)),
  );
  const sections = buildCompSections(matching, {
    activeId: saved.active,
    filter: libraryScope === "personal" ? "Todas" : tierFilter,
    set: dataset.set,
    patch: dataset.patch,
  });
  const visible: Comp[] = sections.flatMap((s) => s.comps);
  function exploreComp(comp: Comp, section: GuideTab = "overview") {
    followBuild.current=true;
    update({active:comp.id});setTab("comps");setLibraryScope("all");
    setQuery("");setStyleFilter("Todas");setTierFilter("Todas");setSourceFilter("Todas");
    setGuideTab(section);setEditor(false);setExpanded(true);
    requestAnimationFrame(()=>document.querySelector(`.comp-row[data-comp-id="${comp.id}"]`)?.scrollIntoView({block:"start",behavior:reducedVisualMotion()?"auto":"smooth"}));
  }
  const displayedPin = previewPinnedId ? null : saved.pinned;
  const planAsideProps={comp:pinned && displayedPin?{...pinned,champions:saved.selected}:undefined,owned:pinned?saved.checklists?.[pinned.id]||[]:[],onOwnedChange:(owned:string[])=>{if(pinned)setSaved(prev=>({...prev,checklists:{...prev.checklists,[pinned.id]:owned}}))},overlay,reader,hits,onPlanner:()=>{if(pinned)update({active:pinned.id});setTab('planner')},onOverlay:toggleOverlay,onUnpin:()=>update({pinned:null}),onSettings:()=>setTab('overlay'),onGuide:(section:GuideTab)=>{if(pinned)exploreComp(pinned,section)}};
  const duoConnected = Boolean(social?.session && social?.partner);
  if (!personal.ready) return <main className="app-shell" role="status">Carregando suas comps…</main>;
  const personalStatus = {
    loading: "Conectando à sua conta…",
    pending: "Sincronizando com sua conta…",
    synced: "Sincronizadas com sua conta",
    offline: "Salvas neste PC · aguardando conexão",
    conflict: "Uma alteração de outro dispositivo foi recebida",
  }[personal.status];
  return (
    <PivotTiersContext.Provider value={catalogStatus.snapshot.tiers}>
    <PivotAugmentContext.Provider value={catalogAugments}>
      <CompChampionPopupProvider comps={saved.comps} statistics={catalogStatus.snapshot.championStatistics}
        scope={tab === "comps" && !editor ? `${active.id}:${guideTab}:${expanded}:${libraryScope}:${query}:${styleFilter}:${tierFilter}` : null}>
      <div className="app-shell workspace-v4 zyon-reimagined zyon-absol-shell">
        <dialog ref={removeDialog} className="zy-personal-delete-dialog" aria-labelledby="zy-personal-delete-title" onClose={() => setRemoveCandidate(null)}>
          {removeCandidate && <>
            <h2 id="zy-personal-delete-title">Excluir composição?</h2>
            <p><strong>{removeCandidate.name}</strong> será removida de Minhas comps{personal.enabled ? " em todos os dispositivos da sua conta" : ""}.</p>
            <div className="zy-personal-delete-actions">
              <button type="button" autoFocus onClick={() => removeDialog.current?.close()}>Cancelar</button>
              <button type="button" onClick={removePersonalComp}><Trash2 size={15} />Excluir comp</button>
            </div>
          </>}
        </dialog>
        {quality === "quality" ? <TacticalPixelBg /> : quality === "balanced" && <div className="zy-pixel-bg zy-static-grid" aria-hidden="true" />}
        <div className="main-shell">
          <img className="zy-shell-art" src={splash(active.carry)} alt="" draggable={false} fetchPriority="high"/>
          <AbsolTopBar
            tab={seasonPreview ? "set19" : tab}
            onSelectTab={id=>{setSeasonPreview(false);setEditProfileOnOpen(false);setTab(id);}}
            seasonPreview={seasonPreview}
            onSeasonPreview={selectSeason}
            pageTitle={seasonPreview ? "Prismatic Tour" : pageTitle[tab]}
            setLabel={String(dataset.set)}
            patchLabel={String(catalogStatus.snapshot.edition.patch)}
            duoPartner={social?.partner?.display_name || null}
            duoConnected={duoConnected}
            duoNotices={social?.notices?.length || 0}
            overlayOn={overlay}
            onToggleOverlay={toggleOverlay}
            appVersion={appVersion}
            profileName={social?.profile?.display_name || null}
            onMinimize={() => window.zyon?.minimize()}
            onClose={() => window.zyon?.close()}
          />
          {previewVisited && <Set19Frame visible={seasonPreview} graphicsMode={quality} customCursor={customCursor} />}
          <div className="zy-season-live" hidden={seasonPreview}>
          <div className="workspace-heading">
            <div>
              <EyebrowLoader
                label={
                  tab === "comps"
                    ? `SET ${dataset.set} · PATCH ${catalogStatus.snapshot.edition.patch}`
                    : tab === "duo"
                      ? duoConnected
                        ? `DUPLA CONECTADA · ${social?.partner?.display_name?.toUpperCase() || "PARCEIRO"}`
                        : "MODO DUPLA"
                      : `ZYON TFT · ${pageTitle[tab].toUpperCase()}`
                }
                accent={tab === "duo" || duoConnected ? "lime" : "crimson"}
              />
              <GlitchRevealText text={pageTitle[tab]} triggerKey={tab} as="h1" />
              <p>
                {tab === "comps"
                  ? "Encontre sua comp. Sincronize com sua dupla. Entre no jogo."
                  : tab === "planner"
                    ? "Posicione, equipe e construa o seu próximo tabuleiro."
                    : tab === "champions"
                      ? "Campeões, características e receitas do set 18."
                      : tab === "overlay"
                        ? "Janela, monitor e leitura local da loja."
                        : tab==='duo' ? 'Contas, amigos e planos compartilhados para jogar em dupla.'
                        : tab==='account' ? 'Seu perfil, sua conexão e seus amigos no Zyon.'
                        : "Do plano fixado ao destaque na loja."}
              </p>
            </div>
            {pinned && displayedPin && (
              <div className="zy-active-plan-chip">
                <img src={portrait(pinned.carry)} alt="" />
                <div>
                  <small>PLANO NO OVERLAY</small>
                  <strong>{pinned.name}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => exploreComp(pinned, "overview")}
                >
                  Ver guia
                </button>
              </div>
            )}
          </div>
          <div className={`workspace-content ${tab==='planner'?'planner-content':''} ${tab==='comps'?'has-context':''}`}>
            {tab === "comps" ? (
              <div className="composition-layout">
                <section
                  className="comp-feed"
                  aria-label="Biblioteca de composições"
                  tabIndex={0}
                >

                  <div className="library-scope-bar">
                    <div className="library-scopes" role="group" aria-label="Composi��es exibidas">
                      {([["all", "Todas as comps"], ["personal", "Minhas comps"], ["pinned", "Fixadas"]] as const).map(([scope, label]) => (
                        <button type="button" key={scope} aria-pressed={libraryScope === scope} onClick={() => setLibraryScope(scope)}>
                          {label}
                          {scope === "all" && <span className="library-count">{saved.comps.length}</span>}
                          {scope === "pinned" && <BrandMark />}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="library-create" onClick={createComp}><Plus size={16} />Nova comp</button>
                  </div>
                  <div className="feed-toolbar">
                    <label className="search-field">
                      <Search size={16} />
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar composição ou campeão"
                        aria-label="Buscar comp ou campeão"
                      />
                    </label>
                    <LibraryFilter label="Filtrar por estilo" value={styleFilter} options={styleOptions} onChange={setStyleFilter} />
                    <LibraryFilter label="Filtrar por tier" value={tierFilter} options={tierOptions} onChange={setTierFilter} />
                    <button
                      className="icon-button library-options-trigger"
                      aria-label="Opções da biblioteca"
                      title="Opções da biblioteca"
                      popoverTarget="zy-library-options"
                    >
                      <SlidersHorizontal size={18} />
                    </button>
                    <div id="zy-library-options" popover="auto" className="zy-library-options">
                      <h3>Filtros da biblioteca</h3>
                      <div className="library-option-field">
                        <span>Estilo de jogo</span>
                        <LibraryFilter label="Estilo de jogo" value={styleFilter} options={styleOptions} onChange={setStyleFilter} />
                      </div>
                      <div className="library-option-field">
                        <span>Classificação</span>
                        <LibraryFilter label="Classificação" value={tierFilter} options={tierOptions} onChange={setTierFilter} />
                      </div>
                      <div className="library-option-field">
                        <span>Fonte</span>
                        <LibraryFilter label="Fonte da composição" value={sourceFilter} options={sourceOptions} onChange={setSourceFilter} />
                      </div>
                      <button onClick={()=>{setQuery('');setStyleFilter('Todas');setTierFilter('Todas');setSourceFilter('Todas');document.getElementById('zy-library-options')?.hidePopover();}}><RotateCw size={14}/>Limpar busca e filtros</button>
                    </div>
                  </div>
                  <div className="feed-caption">
                    <span>
                      {visible.length} composições ·{" "}
                      {sections.reduce((n, s) => n + s.builds, 0)} builds
                    </span>
                    {libraryScope === "personal" && personal.enabled
                      ? <span role="status">{personalStatus}</span>
                      : <span>{sourceFilter === "Todas" ? "Tiers de cada fonte" : sourceFilter}</span>}
                  </div>

                  <div className="comp-list" ref={libraryRef}>
                    <span key={libraryScope} className="zy-library-scope-sweep" aria-hidden="true" />
                    {sections.map((section) => (
                      <section
                        className="tier-section"
                        key={section.id}
                        data-tier={section.id}
                        aria-labelledby={`tier-heading-${section.id}`}
                      >
                        <header className="tier-section-heading">
                          <TierBadge tier={section.id} />
                          <div>
                            <h2 id={`tier-heading-${section.id}`}>
                              {section.title}
                            </h2>
                            <p>{section.description}</p>
                          </div>
                          <span className="zy-tier-count">
                            {section.comps.length} comps
                            {section.builds !== section.comps.length
                              ? ` / ${section.builds} builds`
                              : ""}
                          </span>
                        </header>
                        <div className="tier-section-cards">
                          {section.comps.map((c: Comp) => (
                            <article
                              className={`comp-row ${c.id === active.id ? "row-selected" : ""} ${c.id === displayedPin ? "row-pinned" : ""} ${c.id === active.id && expanded ? "row-expanded" : ""}`}
                              key={c.id}
                              data-comp-id={c.id}
                              data-tier={compTier(c)}
                              data-pinned={c.id === displayedPin || undefined}
                            >
                              <LibraryCompSummary comp={c} expanded={c.id === active.id && expanded} pinned={displayedPin === c.id}
                                lazyRoster={quality !== "quality"} onToggle={toggleCompDetails} onPin={pin} onAugments={openCompAugments}
                                onDelete={libraryScope === "personal" ? setRemoveCandidate : undefined} />
                              <CompDetailsMotion instant={quality === "performance"}>
                                {c.id === active.id && expanded ? <>
                                  <div className="detail-toolbar">
                                  <div
                                    className="detail-tabs"
                                    role="tablist"
                                    aria-label="Detalhes da composição"
                                  >
                                      {guideTabs.map((item) => (
                                      <button
                                        key={item.id}
                                        role="tab"
                                        aria-selected={
                                          !editor && guideTab === item.id
                                        }
                                        className={
                                          !editor && guideTab === item.id
                                            ? "tab-active"
                                            : ""
                                        }
                                        onClick={() => {
                                          setEditor(false);
                                          setGuideTab(item.id);
                                        }}
                                      >
                                        {item.id==="items" ? <Swords size={14}/> : item.id==="augments" ? <Sparkles size={14}/> : item.id==="units" ? <Layers3 size={14}/> : item.id==="progression" ? <ArrowRight size={14}/> : <LayoutGrid size={14}/>}
                                        {item.label}
                                      </button>
                                    ))}
                                    <button
                                      role="tab"
                                      aria-selected={editor}
                                      className={editor ? "tab-active" : ""}
                                      onClick={() => setEditor(true)}
                                    >
                                      Editar comp
                                    </button>
                                  </div>
                                  <button className="detail-pin zy-chamfer-control" aria-pressed={displayedPin===c.id} onClick={()=>pin(c)}>
                                    <BrandMark/><span>{displayedPin===c.id?'Remover do overlay':'Escolher para o overlay'}</span>
                                  </button>
                                  <button
                                    className="detail-planner"
                                    onClick={() => openPlanner()}
                                  >
                                    <LayoutGrid size={15} />
                                    Levar para o planejador
                                    <ArrowRight size={14} />
                                  </button>
                                  </div>
                                  {editor ? (
                                    <div className="editor-panel">
                                      <label className="field-label">
                                        Nome da composição
                                        <input
                                          maxLength={40}
                                          value={active.name}
                                          onChange={(e) =>
                                            editPlan({
                                              ...active,
                                              name: e.target.value,
                                            })
                                          }
                                        />
                                      </label>
                                      <p>
                                        Selecione os campeões que você quer
                                        encontrar na loja.
                                      </p>
                                      <div className="editor-champions">
                                        {champions.map((c) => (
                                          <Unit
                                            key={c.id}
                                            id={c.id}
                                            selected={selected.includes(c.id)}
                                            onClick={() => toggleChampion(c.id)}
                                          />
                                        ))}
                                      </div>
                                      {isPersonalComp(activeBase) && (
                                        <button className="delete-comp" type="button" onClick={() => setRemoveCandidate(activeBase)}>
                                          <Trash2 size={14} />
                                          Excluir composição
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <CompGuide
                                      key={active.id}
                                      comp={active}
                                      referenceComp={activeBase}
                                      onRestore={window.zyon&&saved.overlayPlans?.[active.id]?()=>{void window.zyon?.editPlan({type:'restore',compId:active.id});}:undefined}
                                      builds={saved.comps.filter(
                                        (c) =>
                                          c.pivot &&
                                          c.pivot.family ===
                                            active.pivot?.family,
                                      )}
                                      onBuild={(id) => {
                                        followBuild.current = true;
                                        setLibraryScope("all");
                                        update({ active: id });
                                        setExpanded(true);
                                        setQuery("");
                                        setStyleFilter("Todas");
                                        setTierFilter("Todas");
                                      }}
                                      tab={guideTab}
                                      onPlanner={() => openPlanner()}
                                      levelContext={
                                        saved.levelContexts?.[active.id] ||
                                        DEFAULT_LEVEL_CONTEXT
                                      }
                                      onLevelContext={(context) =>
                                        setSaved((prev) => ({
                                          ...prev,
                                          levelContexts: {
                                            ...prev.levelContexts,
                                            [active.id]: context,
                                          },
                                        }))
                                      }
                                    />
                                  )}
                                </> : null}
                              </CompDetailsMotion>
                            </article>
                          ))}
                        </div>
                      </section>
                    ))}
                    {!visible.length && (
                      <div className="empty-library">
                        <Search size={24} />
                        <p>{libraryScope === "personal" && !query ? "Suas comps salvas vão aparecer aqui." : "Nenhuma comp encontrada."}</p>
                        {libraryScope === "personal" && !query ? (
                          <button type="button" onClick={createComp}><Plus size={15} />Nova comp</button>
                        ) : <button
                          onClick={() => {
                            setQuery("");
                            setStyleFilter("Todas");
                            setTierFilter("Todas");
                          }}
                        >
                          Limpar filtros
                        </button>}
                      </div>
                    )}
                  </div>
                  <p className="demo-disclosure">
                    <CircleHelp size={12} />
                    Set {dataset.set} · Comps Mobalytics conferidas em{" "}
                    {dataset.checkedAt}. Consulte a fonte e o patch de cada build.
                  </p>
                </section>
              </div>
            ) : tab==='sources' ? <SourcesPanel status={catalogStatus} busy={catalogBusy} onRefresh={()=>refreshCatalog(true)}/> : tab==='preparation' ? <PreparationAside {...planAsideProps}/> : tab==='account' ? <AccountProfile editOnOpen={editProfileOnOpen} onDuo={()=>setTab('duo')}/> : tab==='duo' ? <main className="social-page"><SocialPanel comp={pinned} planEdit={saved.overlayPlans?.[saved.pinned||'']} onEditProfile={()=>{setEditProfileOnOpen(true);setTab('account');}}/></main> : tab === "planner" ? (
              <Planner
                key={`${active.id}:${plannerFocus || ""}`}
                focusId={plannerFocus}
                itemGuides={catalogStatus.snapshot.comps}
                comp={active}
                onChange={editPlan}
                onPin={() => pin(active)}
                pinned={saved.pinned === active.id}
                onNotify={notify}
              />
            ) : tab === "champions" ? (
              <Database statistics={(catalogStatus.snapshot as any).championStatistics||{}} comps={saved.comps} focusComp={pinned||active} onPlanner={openPlanner} />
            ) : tab === "overlay" ? (
              <SettingsLayout>
                <UpdatesSettings/>
                <section className="overlay-window-settings">
                  <header className="settings-section-heading">
                  <span className="settings-emblem"><Monitor size={23} aria-hidden="true" /></span>
                  <div><h2>Janela do overlay</h2>
                  <p>
                    Abre automaticamente ao confirmar o ouro no TFT. Alt+Tab
                    oculta o painel e os badges; voltar ao jogo retoma a
                    partida. Use o TFT em modo sem bordas.
                  </p></div>
                  </header>
                  <label className="setting-row">
                    <span>
                      Opacidade
                      <small>
                        Mantenha a loja legível por baixo dos marcadores.
                      </small>
                    </span>
                    <input
                      aria-label="Opacidade"
                      type="range"
                      min="30"
                      max="100"
                      value={saved.opacity}
                      onChange={(e) =>
                        update({ opacity: Number(e.target.value) })
                      }
                    />
                    <b>{saved.opacity}%</b>
                  </label>
                  <label className="setting-row">
                    <span>
                      Monitor
                      <small>Onde o TFT e a loja estão aparecendo.</small>
                    </span>
                    <select
                      aria-label="Monitor"
                      value={saved.displayId ?? ""}
                      onChange={(e) =>
                        update({
                          displayId: e.target.value
                            ? Number(e.target.value)
                            : null,
                        })
                      }
                    >
                      <option value="">Monitor principal</option>
                      {monitors.map((m, i) => (
                        <option key={m.id} value={m.id}>
                          Monitor {i + 1} · {m.width}×{m.height}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="setting-row">
                    <span>
                      Painéis separados
                      <small>
                        Abra uma tarefa pelos botões no jogo e fixe uma segunda pelo ícone de alfinete.
                      </small>
                    </span>
                  </div>
                </section>
                <section className="shop-reader-settings">
                  <header className="settings-section-heading">
                  <span className="settings-emblem"><Crosshair size={23} aria-hidden="true" /></span>
                  <div><h2>Leitura da loja</h2>
                  <p>
                    OCR local da loja, do nível e do ouro acima dos cards.
                    Compras confirmadas atualizam as cópias da partida no
                    overlay. Nenhuma imagem é enviada para servidores.
                  </p></div>
                  </header>
                  <div className="reader-status" data-reader-active={reader}>
                    <span className="settings-reader-label" role="status">
                      <span className={reader ? "live-dot" : "idle-dot"} />
                      <span>{status}</span>
                    </span>
                    <button
                      className={reader ? "secondary-button" : "primary-button"}
                      onClick={toggleReader}
                    >
                      {reader ? "Pausar leitura" : "Iniciar OCR local"}
                    </button>
                  </div>
                  <ShopCalibration rect={saved.rect} cardRect={saved.cardRect} levelRect={saved.levelRect} onSave={update}/>
                  <div className="reader-warning">
                    <CircleHelp size={16} />
                    <p>
                      Depois de salvar, volte ao TFT para conferir a leitura e
                      os avisos na loja. Se um nome não for reconhecido com segurança,
                      o aviso desse campeão fica oculto.
                    </p>
                  </div>
                </section>
                <GraphicsSettings mode={quality} customCursor={customCursor}
                  onMode={graphicsMode => void saveGraphics({ graphicsMode })}
                  onCursor={customCursor => void saveGraphics({ customCursor })} />
              </SettingsLayout>
            ) : (
              <main className="help-panel">
                <h2>Você escolhe. O Zyon lembra.</h2>
                <div className="help-step">
                  <BrandMark />
                  <div>
                    <h3>Fixe uma composição</h3>
                    <p>
                      Use uma das comps do set 18 ou crie a sua. Os campeões
                      fixados são a lista de alvos dos badges.
                    </p>
                  </div>
                </div>
                <div className="help-step">
                  <RotateCw />
                  <div>
                    <h3>Prepare seu plano</h3>
                    <p>
                      Confira a equipe por nível, os itens e os aprimoramentos.
                      Durante a partida, ajuste os campeões na aba Planejar
                      do overlay.
                    </p>
                  </div>
                </div>
                <div className="help-step">
                  <Monitor />
                  <div>
                    <h3>Abra sobre o jogo</h3>
                    <p>
                      Ative o overlay e a leitura para acompanhar nível, ouro e
                      compras. Consulte Equipe, Itens e Partida sem sair do
                      jogo. Ctrl+Shift+G oculta ou restaura os painéis; Ctrl+Shift+O abre ou oculta
                      tudo (Ctrl+Shift+Y se o atalho principal estiver ocupado). Ctrl+Shift+Q encerra o app. A leitura da loja pode
                      ser iniciada em Leitura e partida; calibre em Preferências.
                    </p>
                  </div>
                </div>
                <div className="help-disclaimer">
                  Zyon é um projeto pessoal independente, sem afiliação ou
                  aprovação da Riot Games. As imagens pertencem à Riot Games.
                  Catálogo do set 18, com comps do patch 18.6 conferidas em
                  14/11/2026 no Mobalytics. A curadoria é atualizada
                  manualmente.
                </div>
              </main>
            )}
            {tab==='comps'&&<PlanAside {...planAsideProps}/>}
          </div>
          </div>
          <footer className="statusbar">
            <span>
              <span className="tiny-dot" />
              Salvo neste dispositivo
            </span>
            <span>
              {reader ? "Leitura do jogo ativa" : "Pronto para jogar"}
              <i />
              Zyon {appVersion}
            </span>
          </footer>
        </div>
        {tab!=='duo'&&<SocialNotifications social={social} onOpen={()=>setTab('duo')}/>}
        {toast && (
          <div className="toast" role="status">
            <Check size={16} />
            {toast}
          </div>
        )}
      </div>
      </CompChampionPopupProvider>
    </PivotAugmentContext.Provider>
    </PivotTiersContext.Provider>
  );
}
