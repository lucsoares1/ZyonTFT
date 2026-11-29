import { OverlayTransitions } from "./OverlayTransitions";
import { TraitRail } from "./ZyonPieces";
import { BoardPanel, UnitStrip } from "./TftPanels";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check, Search, ArrowRight, ArrowLeft, Crosshair, LoaderCircle, ChevronDown, Flag, Layers3, RefreshCw, X, Zap } from "lucide-react";
import { byId, dataset, portrait, splash, type Comp } from "./data";
import { CompTierBadge } from "./CompTier";
import {
  CompPerformance,
  CarryBuildStats,
  CompactAugments,
  PerformanceSource,
} from "./CompPerformance";
import { AugmentGuide, ItemOrder } from "./PivotGuide";
import {effectiveComp} from './duo-plans.mjs';
import {compTier, sourceRank, tierSections} from './comp-tiers.mjs';
import {boardPositionCaption} from './board-preview.mjs';
import { CompGoldSpend } from './CompGoldSpend';
import { sourceLogos } from './source-logos';
const searchable = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const cardBatchSize = 10;
const emptyComps: Comp[] = [];

function OverlaySourceFilter({ sources, value, onChange }: {
  sources: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  return (
    <div className="overlay-source-filter" onKeyDown={event => {
      if (event.key !== 'Escape' || !menu.current?.matches(':popover-open')) return;
      event.stopPropagation();
      menu.current.hidePopover();
      trigger.current?.focus();
    }}>
      <button type="button" ref={trigger} className="overlay-source-trigger" popoverTarget={id} aria-label={`Fonte da composição no overlay, ${value || 'Todas as fontes'}`}>
        {sourceLogos[value]&&<img src={sourceLogos[value]} alt=""/>}
        <span>{value || 'Todas as fontes'}</span>
        <ChevronDown size={13} aria-hidden="true"/>
      </button>
      <div id={id} ref={menu} className="overlay-source-menu" popover="auto" role="group" aria-label="Fontes da composição" onKeyDown={event => {
        const buttons = [...event.currentTarget.querySelectorAll('button')];
        const index = buttons.findIndex(button => button === event.target);
        const next = { ArrowDown: (index + 1) % buttons.length, ArrowUp: (index - 1 + buttons.length) % buttons.length, Home: 0, End: buttons.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        buttons[next]?.focus();
      }}>
        <div className="overlay-source-options">{['', ...sources].map(name => <button type="button" key={name} aria-pressed={name===value} onClick={()=>{
          onChange(name);
          menu.current?.hidePopover();
          trigger.current?.focus();
        }}>
          {sourceLogos[name] ? <img src={sourceLogos[name]} alt=""/> : <Layers3 size={14} aria-hidden="true"/>}
          <span>{name || 'Todas as fontes'}</span>
          {name===value&&<Check className="overlay-source-check" size={14} aria-hidden="true"/>}
        </button>)}</div>
      </div>
    </div>
  );
}

export function OverlayComps({ state, onBack }: { state: any; onBack?: () => void }) {
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const previousInspect = useRef<string | null>(null);
  const moreCards = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(""),
    [busy, setBusy] = useState<string | null>(null),
    [error, setError] = useState(""),
    [inspect, setInspect] = useState<string | null>(null),
    [detailTab, setDetailTab] = useState<"overview" | "transitions" | "items" | "augments" | "gold">("overview"),
    [scope,setScope]=useState<'all'|'top'|'personal'>('all'),
    [source,setSource]=useState(''),
    [sort,setSort]=useState<'tier'|'average'|'games'>('tier');
  const [cardWindow, setCardWindow] = useState({ filter: "", count: cardBatchSize });
  const filter = JSON.stringify([query, scope, source, sort]);
  const cardCount = cardWindow.filter === filter ? cardWindow.count : cardBatchSize;
  const comps: Comp[] = state.saved?.comps || emptyComps;
  const sources = useMemo(() => [...new Set(comps.flatMap(comp => comp.source?.name ? [comp.source.name] : []))], [comps]);
  const matches = useMemo(() => {
    const term = searchable(query.trim());
    const result=comps.filter(c=>scope==='all'||scope==='personal'&&c.style==='Personalizada'||scope==='top'&&c.style!=='Personalizada'&&['S','A'].includes(c.tier||'')).filter((c) =>
      searchable(
        `${c.name} ${c.style} ${c.champions.map((id) => byId[id]?.name || "").join(" ")}`,
      ).includes(term),
    ).filter(c=>scope==='personal'||!source||c.source?.name===source);
    if(sort==='tier')result.sort((a,b)=>sourceRank(a)-sourceRank(b)||tierSections.findIndex(s=>s.id===compTier(a,dataset))-tierSections.findIndex(s=>s.id===compTier(b,dataset)));
    if(sort==='average')result.sort((a,b)=>(a.pivot?.statistics?.performance?.average??99)-(b.pivot?.statistics?.performance?.average??99));
    if(sort==='games')result.sort((a,b)=>(b.pivot?.statistics?.performance?.games??0)-(a.pivot?.statistics?.performance?.games??0));
    return result;
  }, [comps, query,scope,sort,source]);
  const referenceComp=comps.find((c) => c.id === inspect);
  const detail = effectiveComp(referenceComp,state.overlayPlans?.[inspect||''],byId) as Comp|undefined;
  const opening = (detail?.pivot?.openers || referenceComp?.pivot?.openers || []).filter(id => byId[id]);
  useEffect(() => {
    const sentinel = moreCards.current;
    if (!sentinel || detail || cardCount >= matches.length) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      setCardWindow({ filter, count: cardCount + cardBatchSize });
    }, { root: sentinel.closest(".game-content"), rootMargin: "180px 0px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filter, cardCount, matches.length, Boolean(detail)]);
  useEffect(() => {
    if (inspect) detailHeading.current?.focus();
    else if (previousInspect.current)
      document
        .querySelector<HTMLButtonElement>(
          `[data-comp="${CSS.escape(previousInspect.current)}"] .overlay-comp-detail-open`,
        )
        ?.focus();
    previousInspect.current = inspect;
  }, [inspect]);
  async function choose(id: string) {
    if(busy!==null||id===state.pinned)return;
    setBusy(id);
    setError("");
    try {
      if (!(await window.zyon?.chooseComp(id)))
        setError("Não foi possível trocar a composição. Tente novamente.");
    } catch {
      setError("Não foi possível trocar a composição. Tente novamente.");
    } finally {
      setBusy(null);
    }
  }
  if (detail)
    return (
      <section
        className="overlay-comp-detail"
        aria-label={`Detalhes de ${detail.name}`}
      >
        <div className="zy-overlay-inspector-toolbar"><button
          className="overlay-comp-detail-back"
          onClick={() => setInspect(null)}
        >
          <ArrowLeft size={14} />
          Todas as comps
        </button>
        <button className="overlay-comp-use" data-in-use={detail.id===state.pinned} disabled={detail.id===state.pinned||busy!==null} aria-busy={busy===detail.id} aria-label={detail.id===state.pinned?`Composição ${detail.name} em uso`:`Usar composição ${detail.name}`} onClick={()=>choose(detail.id)}>
          {busy===detail.id?<><LoaderCircle size={15} className="overlay-choice-spinner"/>Aplicando…</>:detail.id===state.pinned?<><Check size={15}/>Em uso</>:<>Usar comp<ArrowRight size={15}/></>}
        </button></div>
        <header className="overlay-comp-detail-top">
          {byId[detail.carry] && <img src={portrait(detail.carry)} alt="" />}
          <div>
            <h2 ref={detailHeading} tabIndex={-1}>{detail.name}</h2>
            <p>{detail.style} <span aria-hidden="true">/</span> {detail.champions.length} campeões</p>
            <PerformanceSource comp={detail} />
          </div>
          <CompTierBadge comp={detail} />
        </header>
        {detail.id !== state.pinned && <CompPerformance comp={detail} />}
        {error && <p role="alert">{error}</p>}
        <div
          className="overlay-comp-detail-tabs"
          role="tablist"
          aria-label="Detalhes da comp no overlay"
        >
          <button role="tab" aria-selected={detailTab==='overview'} onClick={()=>setDetailTab('overview')}>Visão geral</button>
          <button role="tab" aria-selected={detailTab==='transitions'} onClick={()=>setDetailTab('transitions')}>Transições</button>
          <button role="tab" aria-selected={detailTab==='gold'} onClick={()=>setDetailTab('gold')}>Ouro</button>
          <button
            role="tab"
            aria-selected={detailTab === "items"}
            onClick={() => setDetailTab("items")}
          >
            Itens dos carries
          </button>
          <button
            role="tab"
            aria-selected={detailTab === "augments"}
            onClick={() => setDetailTab("augments")}
          >
            Aprimoramentos
          </button>
        </div>
        {detailTab === 'overview' ? (
          <div className="overlay-comp-overview">
            <section className="zy-inspect-team zy-transition-board" aria-label="Posicionamento final">
              <header>
                <h3><Crosshair size={15} /> Equipe final</h3>
                <button className="overlay-comp-detail-open" onClick={() => setDetailTab('transitions')}>Ver por nível <ArrowRight size={14} /></button>
              </header>
              <BoardPanel comp={detail} native />
              <p className="zy-transition-note">{boardPositionCaption(detail)}</p>
            </section>
            {opening.length > 0 && <section className="zy-inspect-opening">
              <h3>Primeiras peças do guia</h3>
              <UnitStrip comp={{...detail, items: {}}} ids={opening} />
            </section>}
            <ItemOrder comp={detail.pivot ? detail : referenceComp || detail} />
            {detail.id === state.pinned && Boolean(state.overlayPlans?.[detail.id]) && (
              <button className="overlay-comp-detail-open" onClick={() => void window.zyon?.editPlan({type:'restore',compId:detail.id})}>Restaurar plano do guia</button>
            )}
            <section className="overview-augment-callout">
              <h3>Aprimoramentos da comp</h3>
              <CompactAugments comp={detail} onOpen={() => setDetailTab('augments')} />
              <button className="overlay-comp-detail-open" onClick={() => setDetailTab('augments')}>Ver recomendações <ArrowRight size={14} /></button>
            </section>
          </div>
        ) : detailTab === 'transitions' ? (
          <OverlayTransitions key={detail.id} comp={detail} reference={referenceComp}
            context={detail.id === state.pinned ? state.gameSession?.context : undefined} />
        ) : detailTab === "items" ? (
          <>
            <CarryBuildStats comp={detail} />
            {!detail.pivot?.statistics?.itemBuilds.length && (
              <p className="game-caption">
                Sem amostra de conjuntos publicada para este plano. Os itens
                definidos continuam disponíveis na aba Itens da comp escolhida.
              </p>
            )}
          </>
        ) : detailTab === "gold" ? (
          <CompGoldSpend comp={detail} reference={referenceComp}/>
        ) : (
          <AugmentGuide comp={detail} />
        )}
      </section>
    );
  return (
    <section
      className="overlay-comp-library zy-compact-library"
      aria-label="Composições no overlay"
      onKeyDown={event=>{
        if(event.key==='Escape' && event.target instanceof Element && event.target.closest('select')) event.stopPropagation();
      }}
    >
      <header>
        {onBack && <button className="overlay-comp-detail-back" aria-label="Voltar à comp" title="Voltar à comp" onClick={onBack}><ArrowLeft size={17} /></button>}
        <h2>Composições</h2>
        <span className="overlay-comp-results" aria-live="polite">{matches.length} {matches.length===1?'comp':'comps'}</span>
      </header>
      <div className="overlay-library-tools"><label className="overlay-comp-search">
        <Search size={16} />
        <input
          aria-label="Buscar composição no overlay"
          placeholder="Buscar comp ou campeão"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && <button type="button" aria-label="Limpar busca de comps" onClick={()=>setQuery('')}><X size={14}/></button>}
      </label><span className="zy-compact-library-select"><select aria-label="Ordenar comps no overlay" value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="tier">Por tier</option><option value="average">Melhor média</option><option value="games">Mais jogadas</option></select><ChevronDown size={13} aria-hidden="true"/></span></div>
      <div className="zy-compact-library-filters">
        <nav className="overlay-library-scopes" aria-label="Filtrar comps no overlay">{([['all','Todas'],['top','S e A'],['personal','Minhas comps']] as const).map(([id,label])=><button key={id} aria-pressed={scope===id} onClick={()=>setScope(id)}>{label}</button>)}</nav>
        {scope!=='personal'&&sources.length>0&&<OverlaySourceFilter sources={sources} value={source} onChange={setSource}/>}
      </div>
      {error && (
        <p className="duo-error" role="alert">
          {error}
        </p>
      )}
      <div className="overlay-comp-grid">
        {matches.slice(0, cardCount).map((c) => {
          const selected = c.id === state.pinned;
          const plan = c.style.startsWith('Fast') ? 'fast' : c.style.startsWith('Slow roll') ? 'reroll' : 'other';
          const StyleIcon = plan === 'fast' ? Zap : plan === 'reroll' ? RefreshCw : Layers3;
          return (
            <article
              key={c.id}
              className="overlay-comp-option"
              aria-label={`Composição ${c.name}`}
              data-comp={c.id}
              data-current={selected || undefined}
            >
              <div className="overlay-selected-card">
                <div className="overlay-card-art" data-carry={c.carry}>{byId[c.carry]&&<img src={splash(c.carry)} alt="" loading="lazy" draggable={false}/>}</div>
                <div className="overlay-card-heading">
                  <CompTierBadge comp={c}/>
                  <h3 title={c.name}>{c.name}</h3>
                  <div className="overlay-card-meta">
                    <span className="zy-style-tag" data-plan={plan}><StyleIcon size={12}/>{c.style.replace(/\s*·\s*nível\s*/iu,' ')}</span>
                    {c.pivot?.finalLevel&&<span className="zy-level-tag"><Flag size={11}/>Nv. {c.pivot.finalLevel}</span>}
                    {c.source&&<span className="overlay-card-source" title={`Patch ${c.source.patch}`}>
                      {sourceLogos[c.source.name]&&<img src={sourceLogos[c.source.name]} alt="" loading="lazy"/>}{c.source.name}
                    </span>}
                  </div>
                </div>
                <div className="overlay-card-traits"><TraitRail comp={c}/><CompactAugments comp={c} onOpen={()=>{setInspect(c.id);setDetailTab('augments');}}/></div>
                <div className="overlay-card-roster" style={{'--roster-count':c.champions.length} as CSSProperties}><UnitStrip comp={c} showStars framedItems lazy/></div>
                <CompPerformance comp={c}/>
                <div className="overlay-card-actions">
                  <button className="overlay-comp-use" data-in-use={selected} disabled={selected||busy!==null} aria-busy={busy===c.id} aria-label={selected?`Composição ${c.name} em uso`:`Usar composição ${c.name}`} onClick={()=>choose(c.id)}>
                    {busy===c.id?<><LoaderCircle size={15} className="overlay-choice-spinner"/>Aplicando…</>:selected?<><Check size={15}/>Em uso</>:<>Usar comp<ArrowRight size={15}/></>}
                  </button>
                  <button className="overlay-comp-detail-open" aria-label={`Ver detalhes de ${c.name}`} onClick={()=>{setInspect(c.id);setDetailTab('overview');}}>Ver detalhes<ArrowRight size={14}/></button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {cardCount < matches.length && <div className="overlay-library-sentinel" ref={moreCards} aria-hidden="true" />}
      {!matches.length && (
        <div className="overlay-comp-empty">
          <p>Nenhuma comp encontrada.</p>
          <button type="button" onClick={()=>{setQuery('');setScope('all');setSource('');}}>Limpar filtros</button>
        </div>
      )}
    </section>
  );
}
