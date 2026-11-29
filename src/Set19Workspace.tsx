import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Layers3, Pencil, RefreshCw, Search } from "lucide-react";
import { CompFace } from "./ZyonPieces";
import { CompPerformance } from "./CompPerformance";
import { CompGuide, guideTabs, type GuideTab } from "./CompGuide";
import { CompChampionPopupProvider } from "./CompChampionPopup";
import { Database } from "./Workspace";
import { Planner } from "./PlannerStudio";
import { mergePartnerChampionStatistics } from "./partner-catalog.mjs";
import { byId, loadPreviewData, type Comp } from "./data";
import { PivotAugmentContext, PivotGuide, PivotTiersContext } from "./PivotGuide";
import { augmentCatalog } from "./comp-augments.mjs";
import { DEFAULT_LEVEL_CONTEXT, type LevelContext } from "./level-planner.mjs";
import { TierBadge } from "./CompTier";
import { LibraryFilter } from "./LibraryFilter";
import { applyGraphicsPreferences } from "./graphics-preferences";
import { sourceLogos } from "./source-logos";
import type { PreviewStatus } from "./set19-types";

const sources = ["Blitz", "MetaTFT"] as const;
const tiers = ["S", "A", "B", "C", "D"];
const folded = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");

export function Set19Workspace() {
  const [status, setStatus] = useState<PreviewStatus>({ snapshot: null, errors: {} });
  const [loading, setLoading] = useState(true);
  const [pinned, setPinned] = useState<string | null>(null);
  const [pinError, setPinError] = useState("");
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.source !== window.parent) return;
      if (event.data?.type === "zyon:set19-pin-state") {
        setPinned(event.data.pinned || null);
        setPinError(event.data.error || "");
        return;
      }
      if (event.data?.type !== "zyon:set19-status") return;
      const result = event.data.result as PreviewStatus;
      if (result.snapshot) loadPreviewData(result.snapshot.data, result.snapshot.patch);
      setStatus(result);
      setLoading(Boolean(event.data.loading));
      applyGraphicsPreferences(event.data.graphicsMode, Boolean(event.data.customCursor));
    }
    window.addEventListener("message", receive);
    window.parent.postMessage({ type: "zyon:set19-ready" }, "*");
    return () => window.removeEventListener("message", receive);
  }, []);
  return <main className="workspace-v4 zyon-reimagined zyon-absol-shell zy-set19-workspace">
    <header className="zy-set19-header">
      <div>
        <span>SET 19 · PBE</span>
        <h1>Prismatic Tour</h1>
      </div>
      <div className="zy-set19-header-actions">
      {pinned && <button type="button" onClick={() => window.parent.postMessage({type:"zyon:set19-pin", id:null}, "*")}>Remover do overlay</button>}
      <button type="button" disabled={loading} onClick={() => {
        setLoading(true);
        window.parent.postMessage({ type: "zyon:set19-refresh" }, "*");
      }}><RefreshCw size={15} /> {loading ? "Atualizando…" : "Atualizar fontes"}</button>
      </div>
    </header>
    {pinError && <p className="zy-set19-status" role="alert">{pinError}</p>}
    {status.snapshot ? <PreviewLibrary status={status} pinned={pinned} onPin={id => {
      setPinError("");
      window.parent.postMessage({type:"zyon:set19-pin", id: pinned === id ? null : id}, "*");
    }} /> :
      <p className="zy-set19-status" role="status">{loading ? "Carregando as comps do Set 19…" : status.errors.catalog || "As fontes do Set 19 estão indisponíveis."}</p>}
  </main>;
}

function PreviewLibrary({status, pinned, onPin}: {status: PreviewStatus; pinned: string | null; onPin: (id: string) => void}) {
  const snapshot = status.snapshot!;
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const [tier, setTier] = useState("all");
  const [view, setView] = useState<"comps" | "champions" | "planner">("comps");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [guide, setGuide] = useState<GuideTab>("overview");
  const [context, setContext] = useState<LevelContext>({...DEFAULT_LEVEL_CONTEXT});
  const [draft, setDraft] = useState<Comp | null>(null);
  const [plannerFocus, setPlannerFocus] = useState<string>();
  const [notice, setNotice] = useState("");
  const comps = useMemo(() => sources.flatMap(name => snapshot.sources[name]?.comps || []), [snapshot]);
  const statistics = useMemo(() => mergePartnerChampionStatistics(snapshot.sources.Blitz?.championStatistics, snapshot.sources.MetaTFT?.championStatistics), [snapshot]);
  const matching = comps.filter(comp =>
    (source === "all" || source === comp.source?.name) &&
    (tier === "all" || tier === comp.tier) &&
    folded([comp.name, ...comp.champions.map(id => byId[id]?.name)].join(" ")).includes(folded(query.trim())));
  function openPlanner(comp: Comp, focus?: string) {
    setDraft(comp);
    setPlannerFocus(focus);
    setView("planner");
  }
  function toggle(comp: Comp, section: GuideTab = "overview") {
    setExpanded(current => current === comp.id && section === "overview" ? null : comp.id);
    setGuide(section);
    setContext({...DEFAULT_LEVEL_CONTEXT});
  }
  const augments = useMemo(() => augmentCatalog({comps}), [comps]);
  const catalogTiers = useMemo(() => ({
    items: [], augments: Object.keys(snapshot.data.augments).map(id => ({id, tier:""})),
  }), [snapshot]);
  return <PivotTiersContext.Provider value={catalogTiers as typeof import("./data").pivotSnapshot.tiers}>
    <PivotAugmentContext.Provider value={augments}>
    <CompChampionPopupProvider comps={comps} statistics={statistics} scope={`${view}:${expanded}:${guide}`}>
    <div className="zy-set19-toolbar">
      <div className="library-scopes" role="group" aria-label="Seções do Set 19">
        <button type="button" aria-pressed={view === "comps"} onClick={() => setView("comps")}><Layers3 size={15} /> Composições</button>
        <button type="button" aria-pressed={view === "champions"} onClick={() => setView("champions")}>Banco de dados</button>
        {draft && <button type="button" aria-pressed={view === "planner"} onClick={() => setView("planner")}>Planejador</button>}
      </div>
      <div className="zy-set19-sources" aria-label="Status das fontes">
        {sources.map(name => <span key={name} data-stale={Boolean(status.errors[name]) || undefined}>
          <img src={sourceLogos[name]} alt="" />{name} {snapshot.sources[name]?.comps.length ?? "—"}
          {status.errors[name] && <small>{snapshot.sources[name] ? "Cache" : "Indisponível"}</small>}
        </span>)}
        {status.errors.catalog ? <span>Catálogo em cache</span> : <span title="Horário da última consulta às fontes">
          {new Date(snapshot.updatedAt).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"})}
        </span>}
      </div>
    </div>
    {view === "comps" && <>
      <div className="feed-toolbar zy-set19-filters">
        <label className="search-field"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar composição ou campeão" aria-label="Buscar composição ou campeão" /></label>
        <LibraryFilter label="Fonte" value={source} onChange={setSource} options={[{value:"all",label:"Todas as fontes"}, ...sources.map(name => ({value:name,label:name,icon:sourceLogos[name]}))]} />
        <LibraryFilter label="Tier" value={tier} onChange={setTier} options={[{value:"all",label:"Todos os tiers"}, ...tiers.map(value => ({value,label:`Tier ${value}`}))]} />
      </div>
      <div className="comp-list zy-set19-list">
        {!matching.length && <p className="zy-set19-status">Nenhuma comp corresponde aos filtros.</p>}
        {tiers.map(rank => {
          const cards = matching.filter(comp => comp.tier === rank);
          return cards.length > 0 && <section className="tier-section" data-tier={rank} key={rank} aria-label={`Tier ${rank}`}>
            <header className="tier-section-heading"><TierBadge tier={rank} /><h2>Tier {rank}</h2><span className="zy-tier-count">{cards.length} comps</span></header>
            <div className="tier-section-cards">{cards.map(comp => <article key={comp.id} className={`comp-row ${expanded === comp.id ? "row-expanded" : ""} ${pinned === comp.id ? "row-pinned" : ""}`} data-tier={rank}>
              <div className="comp-row-summary"><CompFace comp={comp} preview lazyRoster pinned={pinned === comp.id} onPin={() => onPin(comp.id)} expanded={expanded === comp.id} onOpen={() => toggle(comp)} onAugments={() => toggle(comp, "augments")}>
                <div className="comp-row-decision"><CompPerformance comp={comp}/></div>
              </CompFace></div>
              {expanded === comp.id && <div className="zy-comp-motion"><div className="comp-expanded">
                <div className="detail-toolbar"><div className="detail-tabs" role="tablist" aria-label="Detalhes da composição">
                  {guideTabs.map(tab => <button type="button" role="tab" aria-selected={tab.id === guide} className={tab.id === guide ? "tab-active" : ""} key={tab.id} onClick={() => setGuide(tab.id)}>{tab.label}</button>)}
                </div><button className="zy-set19-plan" type="button" aria-pressed={pinned === comp.id} onClick={() => onPin(comp.id)}>
                    {pinned === comp.id ? "Remover do overlay" : "Fixar no overlay"}
                  </button><button className="zy-set19-plan" type="button" onClick={() => openPlanner(comp)}><Pencil size={14} /> Planejar</button></div>
                {guide === "progression" ? <PivotGuide comp={comp} context={context} /> : <CompGuide comp={comp} tab={guide} onPlanner={() => openPlanner(comp)} levelContext={context} onLevelContext={setContext} />}
              </div></div>}
            </article>)}</div>
          </section>;
        })}
      </div>
    </>}
    {view === "champions" && <Database comps={comps} statistics={statistics} onPlanner={id => {
      const comp = comps.find(value => id && value.champions.includes(id)) || comps[0];
      if (comp) openPlanner(comp, id);
    }} />}
    {view === "planner" && draft && <>
      <div className="zy-set19-planner-bar"><button type="button" onClick={() => setView("comps")}><ArrowLeft size={15} /> Composições</button><span>Rascunho da prévia</span></div>
      <Planner key={`${draft.id}:${plannerFocus || ""}`} comp={draft} preview itemGuides={comps} onChange={setDraft} onPin={() => {}} pinned={false} onNotify={setNotice} focusId={plannerFocus} />
      {notice && <div className="zy-set19-status" role="status">{notice}</div>}
    </>}
  </CompChampionPopupProvider></PivotAugmentContext.Provider></PivotTiersContext.Provider>;
}
