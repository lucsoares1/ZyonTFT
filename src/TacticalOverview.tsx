import { reducedVisualMotion } from "./graphics-preferences";
import type { Comp } from './data';
import { useContext, useRef, useState } from 'react';
import { byId, itemNames, portrait, splash } from './data';
import { BoardPanel, Items, PublishedBoardOptions, UnitStrip, equipmentFor } from './TftPanels';
import { ArrowRight, Coins, Crosshair, Flag, Minus, Plus, RefreshCw, Star, Timer } from 'lucide-react';
import { boardConstructionLevel, boardPositionCaption, nextBoardReturn, publishedBoard, publishedLevelRoute } from './board-preview.mjs';
import type { LevelContext } from './level-planner.mjs';
import { equipmentGroups } from './plan-summary.mjs';
import { CompChampionHover } from './comp-champion-hover';

type Mode = 'summary' | 'levels' | 'flex';
type Selection = { compId: string; mode: Mode; level: number | 'final'; variant: number };
const metric = new Intl.NumberFormat('pt-BR', {maximumFractionDigits:1});

function PlanBrief({comp,guide}:{comp:Comp;guide?:Comp}) {
 const strategy=guide || comp;
 const spend=strategy.pivot?.goldSpend;
 const series=spend?.levels.length ? spend.levels : spend?.averageRolls || [];
 const max=Math.max(0,...series.map(entry=>entry.rolling));
 const peaks=series.filter(entry=>max>0&&entry.rolling===max).map(entry=>entry.level);
 const targetLevels=(strategy.strategy?.rerollStages || []).map(entry=>entry.level);
 const carry=byId[comp.carry];
 const construction=boardConstructionLevel(strategy);
 return <section className="zy-overview-brief" aria-label="Plano de jogo">
  {carry&&<img className="zy-overview-brief-art" src={splash(carry.id)} alt="" draggable={false}/>}
  <div className="zy-overview-brief-head"><div><h3>Plano de jogo</h3><span>{strategy.style}</span></div>
   {strategy.pivot?.finalLevel&&<span className="zy-overview-final"><Flag size={13}/> Meta do guia · Nv. {strategy.pivot.finalLevel}</span>}
  </div>
  <dl>
   {construction !== undefined && <div><dt>Núcleo montado no roteiro</dt><dd>Nv. {construction}</dd></div>}
   {carry&&comp.champions.includes(carry.id)&&<div><dt>Carry principal</dt><dd>{carry.name}</dd></div>}
   {peaks.length>0?<div><dt><RefreshCw size={13}/> Pico de rolagens</dt><dd>Nv. {peaks.join(' / ')} <small>{metric.format(max)} {spend?.levels.length?'de ouro':'rolagens em média'}</small></dd></div>:
    targetLevels.length>0&&<div><dt><RefreshCw size={13}/> Níveis de reroll do plano</dt><dd>Nv. {targetLevels.join(' / ')}</dd></div>}
  </dl>
 </section>;
}

function PlanEquipment({comp,referenceComp,title='Itens do plano'}:{comp:Comp;referenceComp?:Comp;title?:string}) {
 const groups=equipmentGroups(comp,byId,referenceComp?.pivot?.carries||comp.pivot?.carries);
 const championHover=useContext(CompChampionHover);
 return <section className="zy-summary-equipment" aria-label={title}>
  <header><h3>{title}</h3></header>
  {groups.length?groups.map(group=><div className="zy-summary-equipment-group" key={group.key} data-equipment-group={group.key}>
   <h4>{group.label}</h4><div className="zy-summary-holder-list">{group.ids.map(id=><article className="zy-summary-holder" key={id} data-holder-id={id}>
    <img className={`zy-summary-holder-portrait cost-${byId[id].cost}`} src={portrait(id)} alt={byId[id].name} {...championHover?.(id,comp.id)}/>
    <strong>{byId[id].name}{comp.stars?.[id]===3&&<Star size={12} aria-label="Meta de três estrelas"/>}</strong>
    {equipmentFor(comp,id).length?<Items ids={equipmentFor(comp,id)}/>:<span className="zy-path-note">Sem itens definidos</span>}
   </article>)}</div>
  </div>):<p className="zy-path-note">Este plano ainda não tem itens definidos. Adicione-os no planejador.</p>}
 </section>;
}

/** Read-only guide exploration. Never changes the live level, shopping or saved plan. */
export function TacticalOverview({comp,referenceComp,onRestore,native=false,context}:{comp:Comp;referenceComp?:Comp;onRestore?:()=>void;native?:boolean;context?:Partial<LevelContext>}) {
 const guide=comp.pivot?comp:referenceComp?.pivot?referenceComp:undefined;
 const isAdjusted=Boolean(guide&&guide!==comp);
 const levels=(guide?.pivot?.levels||[]).filter(entry=>entry.units.length);
 const openers=guide?.pivot?.openers||[];
 const priority=guide?.pivot?.itemOrder||[];
 const flex=(guide?.pivot?.upgrades||[]).filter(id=>byId[id]&&!(guide||comp).champions.includes(id));
 const hasFlex=flex.length>0||levels.some(s=>s.variants.length>0);
 const goals=comp.champions.filter(id=>byId[id]&&comp.stars?.[id]===3);
 const initial:Selection={compId:comp.id,mode:'summary',level:'final',variant:-1};
 const [selection,setSelection]=useState<Selection>(initial);
 const layout=useRef<HTMLDivElement>(null);
 const boardPanel=useRef<HTMLElement>(null);
 const requested=selection.compId===comp.id?selection:initial;
 const modeAvailable=requested.mode==='summary'||(requested.mode==='levels'?levels.length>0:hasFlex);
 const current={...requested,mode:modeAvailable?requested.mode:initial.mode,level:requested.level==='final'||levels.some(s=>s.level===requested.level)?requested.level:'final' as const};
 const select=(change:Partial<Selection>)=>setSelection({...current,...change});
 function previewOpening(level:number) {
  select({level,variant:-1});
  if ((layout.current?.clientWidth ?? Infinity) <= 790) {
    boardPanel.current?.scrollIntoView({block:'nearest',behavior:reducedVisualMotion()?'instant':'smooth'});
  }
 }
 const step=current.level==='final'?undefined:levels.find(s=>s.level===current.level);
 const previous=step?levels.filter(s=>s.level<step.level).at(-1):undefined;
 const variants=step?.variants||[];
 const variantIndex=variants[current.variant]?current.variant:-1;
 const continuation=step?levels.filter(s=>s.level>step.level).slice(0,2):levels.slice(-2);
 const basePlan=current.mode==='summary'?comp:guide||comp;
 const baseUnits=step?.units||basePlan.champions;
 const variant=variants[variantIndex];
 const board=step?.boards?.[Math.max(0,current.variant)];
 const units=board?.units||(variant?baseUnits.map(id=>variant.find(s=>s.replaces===id)?.championId||id):baseUnits);
 const preview:Comp=step?publishedBoard(guide||comp,byId,{level:step.level,units,positions:board?.positions,swaps:variant,context}):basePlan;
 const positionCaption = step ? boardPositionCaption(guide || comp, {units, positions: board?.positions || {}}) : boardPositionCaption(basePlan);
 const bare={...comp,items:{},stars:{}};
 const entering=step&&previous?units.filter(id=>!previous.units.includes(id)):[];
 const route=publishedLevelRoute(guide||comp,basePlan);
 const construction=boardConstructionLevel(guide||comp,route);
 const departures=step&&previous?(previous.boards?.[0]?.units ?? previous.units).filter(id=>!units.includes(id)):[];
 const bench=step?departures.filter(id=>nextBoardReturn(id,step.level,route)!==undefined):[];
 const leaving=departures.filter(id=>!bench.includes(id));
 const label=step?`Nível ${step.level}`:isAdjusted&&current.mode!=='summary'?'Equipe final do guia':'Equipe final';
 const stageRolling=step && (step.rollingGold ?? guide?.pivot?.goldSpend?.levels.find(point=>point.level===step.level)?.rolling);
 const averageRolls=step && guide?.pivot?.goldSpend?.averageRolls?.find(point=>point.level===step.level)?.rolling;
 const openingSteps=levels.filter(entry=>entry.level<=7).slice(0,4);
 const components=guide?.pivot?.opening?.components?.filter(id=>itemNames[id]) || [];
 return <div className="zy-tactical-overview zy-plan-explorer zy-comp-overview" data-has-path={true} data-mode={current.mode}>
  <span className="visually-hidden" role="status">Prévia: {label}{variant?`, opção ${variantIndex+1}`:''}.</span>
  <div className="zy-overview-layout" ref={layout}>
  <div className="zy-plan-path">
   <nav className="zy-path-modes" aria-label="Explorar o plano">
    <button aria-pressed={current.mode==='summary'} onClick={()=>select({mode:'summary',level:'final',variant:-1})}>Resumo</button>
    {levels.length>0&&<button aria-pressed={current.mode==='levels'} onClick={()=>select({mode:'levels',variant:-1})}>Níveis</button>}
    {hasFlex&&<button aria-pressed={current.mode==='flex'} onClick={()=>select({mode:'flex',variant:-1})}>Flex</button>}
   </nav>
   {isAdjusted&&<div className="zy-path-reference">{current.mode==='summary'?'Plano ajustado. O roteiro original continua disponível em Níveis.':`Roteiro do guia ${guide?.source?.name || 'publicado'}. Seu plano ajustado pode ter outras peças.`}{onRestore&&<button className="zy-source-restore" onClick={onRestore}>Restaurar plano do guia</button>}</div>}
   {current.mode==='summary'?<div className="zy-comp-summary" aria-label="Resumo da composição">
    <PlanBrief comp={comp} guide={guide}/>
    <section className="zy-overview-opening" aria-label={openingSteps.length||openers.length?'Equipes para começar':'Equipe final'}>
     <header><h3>{openingSteps.length||openers.length?'Equipes para começar':'Equipe final'}</h3>{openingSteps.length>0&&<span>Selecionar para ver no tabuleiro</span>}</header>
     {openingSteps.length>0?<div className="zy-overview-opening-list">{openingSteps.map(entry=>{
      const sample=entry.boards?.[0];
      return <button type="button" className="zy-overview-opening-card" key={entry.level} aria-pressed={current.level===entry.level} aria-label={`Prévia da abertura no nível ${entry.level}`} aria-description={entry.units.map(id=>byId[id]?.name).filter(Boolean).join(', ')} onClick={()=>previewOpening(entry.level)}>
       <span className="zy-overview-opening-level"><b>Nv. {entry.level}</b>{entry.stage&&<small>{entry.stage}</small>}</span>
       <UnitStrip comp={bare} ids={entry.units} focusable={false}/>
       <span className="zy-overview-opening-sample">{sample?.roundWinRate!==undefined?<><b>{metric.format(sample.roundWinRate*100)}%</b><small>Vitórias em rodadas</small></>:sample?.average!==undefined?<><b>{metric.format(sample.average)}</b><small>Colocação média</small></>:<ArrowRight size={15}/>}</span>
      </button>;
     })}</div>:<UnitStrip comp={bare} ids={openers.length?openers:comp.champions.filter(id=>byId[id])}/>}
    </section>
    {!native&&<PlanEquipment comp={comp} referenceComp={guide}/>}
    {levels.length>0&&<button className="zy-path-option" onClick={()=>select({mode:'levels',level:levels[0].level,variant:-1})}>Ver equipe por nível<ArrowRight size={14}/></button>}
   </div>:<>
    {levels.length>0&&<nav className="zy-path-levels" aria-label="Níveis do roteiro">{levels.map(s=><button type="button" className="zy-chamfer-control" key={s.level} aria-pressed={current.level===s.level} onClick={()=>select({level:s.level,variant:-1})}><strong>Nv. {s.level}</strong>{s.stage&&<span>{s.stage}</span>}</button>)}<button type="button" className="zy-chamfer-control" aria-pressed={current.level==='final'} onClick={()=>select({level:'final',variant:-1})}><strong>Final</strong><span>Equipe completa</span></button></nav>}
    <div className="zy-path-content">
     <section className="zy-path-team" aria-label={step?`Equipe no nível ${step.level}`:'Equipe final do roteiro'}>
      <header><div><h3>{label}{variant?` · Opção ${variantIndex+1}`:''}</h3><span>{step?.stage?`Rodada ${step.stage}`:step?'Equipe da etapa':`Núcleo de ${units.length} campeões`}</span></div>{step&&<span>{units.length} campeões</span>}</header>
      {step&&(stageRolling!==undefined||averageRolls!==undefined||board?.roundWinRate!==undefined||board?.average!==undefined||board?.games!==undefined||step.economy.reserve!==undefined||step.economy.floor!==undefined)&&<dl className="zy-path-stage-stats">
        {stageRolling!==undefined?<div><dt>Ouro em rolagens</dt><dd>{metric.format(stageRolling)}</dd></div>:averageRolls!==undefined&&<div><dt>Rolagens em média</dt><dd>{metric.format(averageRolls)}</dd></div>}
        {board?.roundWinRate!==undefined&&<div><dt>Vitórias em rodadas</dt><dd>{metric.format(board.roundWinRate*100)}%</dd></div>}
        {board?.average!==undefined&&<div><dt>Colocação média</dt><dd>{metric.format(board.average)}</dd></div>}
        {board?.games!==undefined&&<div><dt>Tabuleiros</dt><dd>{metric.format(board.games)}</dd></div>}
        {step.economy.reserve!==undefined?<div><dt>Reserva do guia</dt><dd>{step.economy.reserve} ouro</dd></div>:step.economy.floor!==undefined&&<div><dt>Limite do guia</dt><dd>{step.economy.floor} ouro</dd></div>}
      </dl>}
      <UnitStrip comp={preview} ids={units} showStars/>
     </section>
     {(step?.boards?.length ?? 0) > 1 && <PublishedBoardOptions boards={step!.boards!} selected={Math.max(current.variant,0)} onSelect={variant=>select({variant})}/>}
     {variants.length>0&&<div className="zy-path-options" aria-label="Alternativas publicadas"><button className="zy-path-option" aria-pressed={variantIndex===-1} onClick={()=>select({variant:-1})}>Equipe do guia <span>{variantIndex===-1?'Em prévia':'Ver tabuleiro'}</span></button>{variants.map((group,i)=><button className="zy-path-option" key={i} aria-pressed={variantIndex===i} onClick={()=>select({variant:i})}><span>{group.map(s=><span className="zy-swap" key={s.championId}><img src={portrait(s.replaces)} alt={byId[s.replaces]?.name}/><ArrowRight size={12}/><img src={portrait(s.championId)} alt={byId[s.championId]?.name}/><b>{byId[s.championId]?.name}</b></span>)}</span><span>{variantIndex===i?'Em prévia':'Ver opção'}</span></button>)}</div>}
     {current.mode==='flex'?<div className="zy-flex-options"><h3>{flex.length?'Opções para a equipe final':'Substituições por nível'}</h3>{flex.length>0?<><UnitStrip comp={bare} ids={flex}/><p className="zy-path-note">Peças flex publicadas no guia. Ajuste a equipe conforme os espaços disponíveis.</p></>:<p className="zy-path-note">{variants.length?'As substituições publicadas para este nível estão acima.':step?'Nenhuma substituição publicada para este nível. Consulte outra etapa do roteiro.':'Selecione um nível para consultar as substituições publicadas naquela etapa.'}</p>}</div>:<>
      {previous&&<section className="zy-path-changes" aria-label="Mudanças na equipe"><header><h3>Mudanças na equipe</h3><span>Desde o nível {previous.level}</span></header>
       {entering.length>0||leaving.length>0||bench.length>0?<div className="zy-path-transitions">{entering.length>0&&<div><span><Plus size={14}/>Entram</span><UnitStrip comp={bare} ids={entering}/></div>}{bench.length>0&&<div><span><Timer size={14}/>Guarde no banco</span><UnitStrip comp={bare} ids={bench}/></div>}{leaving.length>0&&<div><span><Minus size={14}/>Saem</span><UnitStrip comp={bare} ids={leaving}/></div>}</div>:<p className="zy-path-note">A equipe conserva os mesmos campeões da etapa anterior.</p>}
      </section>}
      {continuation.length>0&&variants.length===0&&<section className="zy-path-continuation"><header><h3>{step?'Próximos níveis':'Outras etapas do guia'}</h3></header>{continuation.map(s=><button type="button" key={s.level} aria-label={`Consultar equipe no nível ${s.level}`} onClick={()=>select({level:s.level,variant:-1})}><span><b>Nível {s.level}</b><span>{s.stage}</span><ArrowRight size={14}/></span><UnitStrip comp={bare} ids={s.units} focusable={false}/></button>)}</section>}
      {basePlan.description&&<details className="zy-path-description"><summary>Como jogar esta comp</summary><p>{basePlan.description}</p></details>}
     </>}
    </div>
   </>}
  </div>
  <div className="zy-plan-field">
   <section className="zy-plan-board" ref={boardPanel} aria-label="Posicionamento em consulta">
    <header><h3><Crosshair size={16}/>Posicionamento</h3><span>{label}{step&&construction!==undefined&&step.level>=construction?(step.level===construction?' · Núcleo montado':' · Ajustes finais'):''}{variant?' · Alternativa':''}</span></header>
    {current.mode==='summary'&&levels.length>0&&<nav className="zy-overview-board-levels" aria-label="Etapa do tabuleiro">
     {levels.map(entry=><button type="button" className="zy-chamfer-control" key={entry.level} aria-pressed={current.level===entry.level} onClick={()=>select({level:entry.level,variant:-1})}><b>Nv. {entry.level}</b>{entry.stage&&<small>{entry.stage}</small>}</button>)}
     <button type="button" className="zy-chamfer-control" aria-pressed={!step} onClick={()=>select({level:'final',variant:-1})}><b>Final</b></button>
    </nav>}
    <BoardPanel comp={preview} native={native} levelView={`${current.level}:${current.variant}`} levelRoute={route} />
    <p className="zy-path-note">{positionCaption} A consulta não altera sua partida.</p>
   </section>
   {current.mode==='summary'&&(components.length>0||goals.length>0)&&<div className="zy-overview-objectives">
    {components.length>0&&<section><header><h3><Coins size={15}/> Componentes da abertura</h3></header><Items ids={components}/></section>}
    {goals.length>0&&<section className="zy-summary-goals"><header><h3><Star size={15}/> Metas de três estrelas</h3></header><UnitStrip comp={bare} ids={goals}/></section>}
   </div>}
   {(priority.length>0||native||current.mode!=='summary')&&<div className="zy-plan-loadouts">
    {priority.length>0&&<section className="zy-plan-priority"><header><h3>{isAdjusted?'Prioridade de itens do guia':'Prioridade de itens'}</h3><span>Ordem do guia</span></header><ol>{priority.map((id,index)=><li key={id+index}><span className="zy-priority-number" aria-label={`Prioridade ${index+1}`}>{String(index+1).padStart(2,'0')}</span><Items ids={[id]}/><span className="zy-priority-name">{itemNames[id]}</span></li>)}</ol></section>}
    {current.mode!=='summary'?<PlanEquipment comp={preview} referenceComp={guide} title={step?'Itens da equipe em prévia':'Itens da equipe final'}/>:native&&<PlanEquipment comp={comp} referenceComp={guide}/>}
   </div>}
  </div>
  </div>
 </div>;
}
