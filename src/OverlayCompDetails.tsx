import { reducedVisualMotion } from "./graphics-preferences";
import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Crosshair, Layers3, Pencil, Sparkles, Star } from 'lucide-react';
import { byId, initialComps, itemNames, pivotSnapshot, portrait, splash, type Comp } from './data';
import { CompTierBadge } from './CompTier';
import { CompPerformance } from './CompPerformance';
import { BoardPanel, Items, equipmentFor } from './TftPanels';
import { TraitRail } from './ZyonPieces';
import { OverlayTransitions } from './OverlayTransitions';
import { OverlayComps } from './OverlayComps';
import { boardConstructionLevel, boardPositionCaption, publishedBoard, publishedLevelRoute } from './board-preview.mjs';
import { CompChampionPopupProvider } from './CompChampionPopup';
import { CompGoldSpend } from './CompGoldSpend';
import { CompChampionHover } from './comp-champion-hover';
import './overlay-comp-details.css';

type DetailTab = 'home' | 'items' | 'champions' | 'transitions' | 'route' | 'planner' | 'augments' | 'gold';
const tabs: [DetailTab, string][] = [['home', 'Início'], ['items', 'Itens'], ['champions', 'Campeões'], ['transitions', 'Transições'], ['route', 'Roteiro'], ['gold', 'Ouro']];

function ChampionPortrait({ id, comp, stars = false }: { id: string; comp: Comp; stars?: boolean }) {
  const championHover = useContext(CompChampionHover);
  return <button type="button" className={`zy-detail-portrait cost-${byId[id].cost}`} aria-label={`Ver itens de ${byId[id].name}`}
    {...championHover?.(id, comp.id)}><img src={portrait(id)} alt="" draggable={false} />{stars && comp.stars?.[id] === 3 && <span className="zy-detail-stars" aria-label="Meta de três estrelas">{[0, 1, 2].map(index => <Star key={index} size={10} fill="currentColor" />)}</span>}</button>;
}

function DetailRoster({ comp, ids = comp.champions, items = true }: { comp: Comp; ids?: string[]; items?: boolean }) {
  const roster = ids.filter(id => byId[id]);
  return <div className="zy-detail-roster" style={{ '--detail-unit-count': Math.max(1, roster.length) } as CSSProperties}>
    {roster.map(id => <div className="zy-detail-unit" key={id}>
      <ChampionPortrait id={id} comp={comp} stars={items} />
      {items && <Items ids={equipmentFor(comp, id)} />}
      <span title={byId[id].name}>{byId[id].name}</span>
    </div>)}
  </div>;
}

function QuickStart({ state, comp, reference }: { state: any; comp: Comp; reference?: Comp }) {
  const guide = comp.pivot ? comp : reference?.pivot ? reference : undefined;
  const adjusted = Boolean(guide && guide !== comp);
  const [selection, setSelection] = useState<{ compId: string; level: number | 'final' }>({ compId: comp.id, level: 'final' });
  const levels = guide?.pivot?.levels || [];
  const selected = selection.compId === comp.id ? selection.level : 'final';
  const step = levels.find(level => level.level === selected);
  const preview: Comp = step ? publishedBoard(guide || comp, byId, { level: step.level, units: step.units, positions:step.boards?.[0]?.positions, context: state.gameSession?.context || {} }) : comp;
  const route = publishedLevelRoute(guide || comp, comp);
  const construction = boardConstructionLevel(guide || comp, route);
  const positioning = useRef<HTMLElement>(null);
  const choose = (level: number | 'final') => setSelection({ compId: comp.id, level });
  function previewStage(level: number | 'final') {
    choose(level);
    const reducedMotion = reducedVisualMotion();
    positioning.current?.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'instant' : 'smooth' });
  }
  const openers = (guide?.pivot?.openers || []).filter(id => byId[id]);
  const carries = [...new Set([comp.carry, ...(guide?.pivot?.carries || [])])].filter(id => byId[id] && comp.champions.includes(id));
  const goals = comp.champions.filter(id => byId[id] && comp.stars?.[id] === 3);
  const priority = guide?.pivot?.itemOrder || [];
  return <div className="zy-detail-start">
    <aside className="zy-detail-progression">
      <section className="zy-detail-block"><header><h2>Progressão da comp</h2></header>
        {adjusted && <p className="zy-detail-note">Sua equipe foi ajustada. As etapas abaixo continuam sendo as do guia original.</p>}
        <div className="zy-detail-steps" aria-label="Consultar a progressão publicada">
          {levels.map(level => (
            <article key={level.level} className="zy-detail-step" data-selected={selected === level.level}>
              <button className="zy-detail-step-select" aria-pressed={selected === level.level}
                aria-label={`Consultar equipe no nível ${level.level}`} onClick={() => previewStage(level.level)}>
                <strong>Nv. {level.level}</strong>
                <span>{level.stage || 'Abertura'}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
              <DetailRoster comp={guide || comp} ids={level.units} items={false} />
            </article>
          ))}
          <button className="zy-detail-final-step" aria-pressed={!step} onClick={() => previewStage('final')}>
            <span className="zy-detail-step-label"><strong>Equipe final</strong><span>{comp.champions.length} campeões</span><ArrowRight size={14} aria-hidden="true" /></span>
          </button>
        </div>
        {!levels.length && <p className="zy-detail-note">Este plano não tem etapas publicadas. Consulte a equipe final e ajuste-a no planejador.</p>}
      </section>
      {openers.length > 0 && <section className="zy-detail-block"><header><h2>Primeiras peças</h2><span>Guia publicado</span></header><DetailRoster comp={guide || comp} ids={openers} items={false} /></section>}
      {goals.length > 0 && <section className="zy-detail-block"><header><h2>Metas de três estrelas</h2></header><DetailRoster comp={comp} ids={goals} items={false} /></section>}
      {comp.description && <section className="zy-detail-block"><header><h2>Como jogar</h2></header><p className="zy-detail-description">{comp.description}</p></section>}
    </aside>
    <div className="zy-detail-field">
      <section className="zy-detail-positioning" ref={positioning}>
        <header className="zy-detail-section-heading">
          <h2><Crosshair size={16} />Posicionamento</h2>
        </header>
        {levels.length > 0 && (
          <div className="zy-detail-level-picker">
          <span aria-hidden="true">Nível</span>
          <nav className="zy-detail-level-track" aria-label="Nível do posicionamento">
            {levels.map(level => (
              <button type="button" key={level.level} aria-label={`Nível ${level.level}`}
                aria-pressed={selected === level.level} onClick={() => choose(level.level)}>
                {level.level}
              </button>
            ))}
            <button type="button" aria-pressed={!step} onClick={() => choose('final')}>Final</button>
          </nav>
          </div>
        )}
        <p className="zy-detail-board-stage" role="status">
          <strong>{step ? `Nível ${step.level}` : 'Equipe final'}</strong>
          {step && construction !== undefined && step.level >= construction && <span>{step.level === construction ? "Núcleo montado" : "Ajustes finais"}</span>}
          {step?.stage && <span>Rodada {step.stage}</span>}
          {step?.economy?.reserve !== undefined ? <span>Reserva {step.economy.reserve} ouro</span>
            : step?.economy?.floor !== undefined ? <span>Limite {step.economy.floor} ouro</span> : null}
        </p>
        <BoardPanel comp={preview} native traitProgress levelView={selected} levelRoute={route} />
        <p className="zy-detail-note">{boardPositionCaption(step ? guide || comp : comp, step ? {units:step.units, positions:step.boards?.[0]?.positions || {}} : undefined)} A prévia não altera o nível nem as compras da partida.</p>
      </section>
      <div className="zy-detail-bottom">
        {priority.length > 0 && (
          <section className="zy-detail-block zy-plan-priority zy-detail-home-priority">
            <header><h2>Prioridade de itens</h2><span>{adjusted ? 'Guia original' : 'Ordem do guia'}</span></header>
            <ol>
              {priority.map((id, index) => (
                <li key={`${id}-${index}`}>
                  <span className="zy-priority-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <Items ids={[id]} />
                  <span className="zy-priority-name">{itemNames[id] || id}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        {carries.length > 0 && <section className="zy-detail-block"><header><h2>Carries do plano</h2><span>Itens definidos na equipe</span></header><DetailRoster comp={comp} ids={carries} /></section>}
      </div>
    </div>
  </div>;
}

export function OverlayCompDetails({ state, renderGuide }: { state: any; renderGuide: (state: any) => ReactNode }) {
  const comp = state.guideComp as Comp | null;
  const reference = state.baseGuideComp as Comp | undefined;
  const [selected, setSelected] = useState<{ compId: string | null; tab: DetailTab }>({ compId: comp?.id || null, tab: 'home' });
  const tab = selected.compId === comp?.id ? selected.tab : 'home';
  const [error, setError] = useState('');
  const library = state.gameSession?.tab === 'comps';
  const [visitedDetails, setVisitedDetails] = useState(!library);
  useEffect(() => {
    if (!library) setVisitedDetails(true);
  }, [library]);
  const embedded = (legacyTab: string) => renderGuide({ ...state, gameSession: { ...state.gameSession, collapsed: false, shopOnly: false, tab: legacyTab } });
  const select = (next: DetailTab) => { setSelected({ compId: comp?.id || null, tab: next }); };
  const navigate = async (next: string) => {
    setError('');
    try { await window.zyon?.gameAction({ type: 'tab', compId: comp?.id || null, value: next }); }
    catch { setError('Não foi possível abrir a biblioteca. Tente novamente.'); }
  };
  return <CompChampionPopupProvider comps={state.saved?.comps || initialComps}
    statistics={state.championStatistics || pivotSnapshot.championStatistics}
    scope={`${comp?.id || ""}:${library ? "library" : tab}`}>
    {(library || !comp) && <div className="zy-comp-details zy-detail-library">
      {error && <p role="alert">{error}</p>}
      <div className="zy-detail-legacy zy-embedded-guide">
        <div className="game-guide game-wide zy-native-reference">
          <div className="game-content game-tab-comps">
            <OverlayComps state={state} onBack={comp ? () => void navigate('team') : undefined} />
          </div>
        </div>
      </div>
    </div>}
  {comp && (!library || visitedDetails) && <div className="zy-comp-details" hidden={library}>
    <header className="zy-detail-hero">{byId[comp.carry] && <img className="zy-detail-carry-art" src={splash(comp.carry)} alt="" draggable={false} />}<div className="zy-detail-title-row"><CompTierBadge comp={comp} /><div className="zy-detail-identity"><h1>{comp.name}</h1><TraitRail comp={comp} /></div><span className="zy-detail-style">{comp.style}</span><button onClick={() => void navigate('comps')}><Layers3 size={15} />Trocar comp</button></div>
      <div className="zy-detail-hero-content"><div className="zy-detail-core"><span className="zy-detail-core-label">Núcleo da comp · {comp.champions.length} campeões</span><DetailRoster comp={comp} /></div><CompPerformance comp={comp} /></div>
    </header>
    <nav className="zy-detail-tabs" aria-label="Detalhes da composição">{tabs.map(([id, label]) => <button key={id} aria-pressed={tab === id} onClick={() => select(id)}>{label}</button>)}<button aria-pressed={tab === 'augments'} aria-label="Aprimoramentos" title="Aprimoramentos" onClick={() => select('augments')}><Sparkles size={16} /></button>{!state.previewSeason && <button className="zy-detail-plan-button" aria-pressed={tab === 'planner'} onClick={() => select('planner')}><Pencil size={14} />Planejar</button>}</nav>
    {error && <p className="zy-detail-error" role="alert">{error}</p>}
    <div className={`zy-detail-content ${tab === 'home' || tab === 'champions' || tab === 'transitions' || tab === 'gold' ? 'is-document' : 'is-embedded'}`}>
      {tab === 'gold' ? <CompGoldSpend comp={comp} reference={reference}/> :
        tab === 'home' ? <QuickStart key={comp.id} state={state} comp={comp} reference={reference} /> : tab === 'transitions' ? <OverlayTransitions key={comp.id} comp={comp} reference={reference} context={state.gameSession?.context} /> : tab === 'champions' ? <div className="zy-detail-champions"><header><h2>Campeões da equipe</h2><p>Equipamentos do plano. Passe o mouse no retrato para consultar os itens do campeão.</p></header>{comp.champions.filter(id => byId[id]).map(id => <article key={id}><ChampionPortrait id={id} comp={comp} /><div><h3>{byId[id].name}</h3><p>{byId[id].traits.join(' · ')}</p></div>{equipmentFor(comp, id).length ? <Items ids={equipmentFor(comp, id)} /> : <span className="zy-detail-note">Sem itens definidos no plano</span>}</article>)}</div> : <div className="zy-detail-legacy zy-embedded-guide">{embedded(tab)}</div>}
    </div>
  </div>}
  </CompChampionPopupProvider>;
}
