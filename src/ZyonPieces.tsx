import { type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Check, ChevronDown, Flag, Layers3, RefreshCw, Star, Trash2, Zap } from 'lucide-react';
import { BrandMark } from './Brand';
import { allTraits, byId, portrait, splash, traitIcon, type Comp } from './data';
import { CompTierBadge } from './CompTier';
import { Items, UnitStrip, equipmentFor } from './TftPanels';
import { CompactAugments } from './CompPerformance';
import {traitCounts} from './level-planner.mjs';

const rarity = ['#a4aeb9', '#a4aeb9', '#60bd92', '#51a9eb', '#b78aef', '#efc46b', '#ee906c'];
export function HexUnit({comp,id,items=true}:{comp:Comp;id:string;items?:boolean}) {
  const unit=byId[id];
  if(!unit)return null;
  return <div className="zy-piece" style={{'--piece-rarity':rarity[Math.min(unit.cost,6)]} as CSSProperties} title={`${unit.name} · Custo ${unit.cost}${comp.stars?.[id]?` · ${comp.stars[id]} estrelas`:''}`}>
    <div className="zy-piece-frame"><img src={portrait(id)} alt={unit.name} draggable={false}/><span className="zy-piece-name">{unit.name}</span></div>
    {comp.stars?.[id]===3&&<span className="zy-piece-stars" aria-label="Meta de três estrelas">{[0,1,2].map(n=><Star key={n} size={10} fill="currentColor"/>)}</span>}
    {items&&<Items ids={equipmentFor(comp,id)} className="zy-piece-items"/>}
  </div>;
}
export function HexRoster({comp,ids=comp.champions,items=true}:{comp:Comp;ids?:string[];items?:boolean}) {
  return <div className="zy-hex-roster">{ids.map(id=><HexUnit key={id} comp={comp} id={id} items={items}/>)}</div>;
}
const traitTones: Record<number, {name: string; color: string; rank: number}> = {
  1: {name: 'Bronze', color: 'bronze', rank: 1},
  3: {name: 'Prata', color: 'silver', rank: 2},
  4: {name: 'Exclusiva', color: 'unique', rank: 3},
  5: {name: 'Ouro', color: 'gold', rank: 4},
  6: {name: 'Prismática', color: 'prismatic', rank: 5},
};
export function TraitRail({comp, library = false}:{comp:Comp; library?:boolean}) {
  const active = Object.entries(traitCounts(comp.champions, byId)).flatMap(([name, count]) => {
    const trait = allTraits.find(trait => trait.name === name);
    if (!trait) return [];
    const index = trait.breakpoints.reduce((last, min, index) => count >= min ? index : last, -1);
    if (index < 0) return [];
    const tone = traitTones[trait.tierStyles[index] ?? 1] ?? traitTones[1];
    return [{ name, count, tone, label: `${name}: ${count} ${count === 1 ? 'ponto' : 'pontos'} · ${tone.name}` }];
  }).sort((a, b) => b.tone.rank - a.tone.rank || b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
  if (!active.length) return null;
  const limit = library ? 6 : 7;
  const overflow = (after: number) => active.length > after && (
    <span key={after} className="zy-trait-overflow" data-trait-limit={library ? after : undefined} title={active.slice(after).map(trait => trait.label).join('\n')} aria-hidden="true">+{active.length - after}</span>
  );
  return <div className="zy-traits" role="group" aria-label={`Características ativas, sem emblemas: ${active.map(trait => trait.label).join('; ')}`}>
    {active.slice(0, limit).map(({name, count, tone, label}) => (
      <span key={name} className="zy-trait-token" data-tone={tone.color} title={label} aria-hidden="true">
        <span className="zy-trait-emblem"><img src={traitIcon(name)} alt="" /></span><b>{count}</b>
      </span>
    ))}
    {overflow(limit)}
    {library && [2, 3, 4, 5].map(after => overflow(after))}
  </div>;
}
export function CompArtwork({comp}:{comp:Comp}) {
  return <div className="zy-comp-artwork">
    <img className="zy-comp-scene" src={splash(comp.carry)} alt="" loading="lazy" draggable={false}/>
    <div className="zy-comp-emblem"><img src={portrait(comp.carry)} alt={byId[comp.carry]?.name||''} draggable={false}/></div>
    <div className="zy-comp-art-caption"><strong>{byId[comp.carry]?.name}</strong><span>{comp.style}</span></div>
    <CompTierBadge comp={comp}/>
  </div>;
}
export function CompactRoster({comp, framedItems = false, lazy = false}:{comp:Comp;framedItems?:boolean;lazy?:boolean}) {
  const flex=comp.pivot?.upgrades.filter(id=>!comp.champions.includes(id))||[];
  const total=comp.champions.length+flex.length;
  return <div className="zy-compact-roster" style={{'--total-units':total,'--has-flex':flex.length>0?1:0} as CSSProperties}>
    <div className="zy-core-group"><span className="zy-roster-label">Núcleo da comp</span><UnitStrip comp={comp} showStars framedItems={framedItems} lazy={lazy}/></div>
    {flex.length>0&&<div className="zy-flex-group"><span className="zy-roster-label">Flex</span><UnitStrip comp={{...comp,items:{},stars:{}}} ids={flex} showStars lazy={lazy}/></div>}
  </div>;
}
export function CompFace({comp,onOpen,onPin,onAugments,onDelete,preview=false,expanded=false,pinned=false,lazyRoster=false,children}:{comp:Comp;onOpen:()=>void;onPin?:()=>void;onAugments:()=>void;onDelete?:()=>void;preview?:boolean;expanded?:boolean;pinned?:boolean;lazyRoster?:boolean;children?:ReactNode}) {
  const styleKind = comp.style.startsWith('Fast') ? 'fast' : comp.style.startsWith('Slow roll') ? 'reroll' : 'other';
  const StyleIcon = styleKind === 'fast' ? Zap : styleKind === 'reroll' ? RefreshCw : Layers3;
  function handleCardClick(event: MouseEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button, a, input, select')) return;
    onOpen();
  }
  return <div className="zy-comp-face zy-compact-face zy-reference-face zy-library-card" onClick={handleCardClick}>
    <div className="zy-reference-art" data-carry={comp.carry}>
      <div className="zy-library-art-window"><img src={preview ? portrait(comp.carry) : splash(comp.carry)} alt="" draggable={false} loading="lazy"/></div>
    </div>
    <div className="zy-library-card-identity">
      <button type="button" className="zy-comp-title" aria-expanded={expanded} aria-label={`${expanded?'Recolher':'Expandir'} ${comp.name}`} onClick={event=>{event.stopPropagation();onOpen();}}>
        <strong>{comp.name}</strong><ChevronDown size={16} aria-hidden />
      </button>
      <div className="zy-library-card-meta">
        <span className="zy-style-tag" data-plan={styleKind} title={comp.style}><StyleIcon size={12} aria-hidden />{comp.style.replace(/\s*·\s*nível\s*/iu,' ')}</span>
        {comp.pivot?.finalLevel&&<span className="zy-level-tag"><Flag size={11} aria-hidden />Nv. {comp.pivot.finalLevel}</span>}
        {comp.source&&<span className="zy-library-card-source" title={`Patch ${comp.source.patch}`}>{comp.source.name}</span>}
      </div>
    </div>
    <div className="zy-library-card-metrics">{children}</div>
    <div className="zy-library-card-roster"><CompactRoster comp={comp} framedItems lazy={lazyRoster}/></div>
    <div className="zy-library-card-support">
      <TraitRail comp={comp} library/>
      <CompactAugments comp={comp} onOpen={onAugments}/>
    </div>
    {preview && !onPin ? <button type="button" className="zy-comp-select zy-library-card-pin" aria-expanded={expanded} onClick={onOpen}>
      <Layers3 size={25} aria-hidden="true" />
      <span>{expanded ? "Recolher" : "Ver detalhes"}</span>
    </button> : <div className="zy-library-pin-actions">
      <button type="button" className={`zy-comp-select zy-library-card-pin ${pinned?'is-pinned':''}`} aria-pressed={pinned}
        aria-label={pinned?`Remover ${comp.name} do overlay`:`Selecionar ${comp.name} para o overlay`}
        title={pinned?'Comp fixada no overlay · Clique para remover':'Fixar comp no overlay'}
        onClick={event=>{event.stopPropagation();(onPin||onOpen)();}}>
        <BrandMark/>
        <span className="zy-library-pin-label">{pinned&&<Check size={12} aria-hidden />}{pinned?'Fixada no overlay':'Fixar no overlay'}</span>
      </button>
      {onDelete && <button type="button" className="zy-personal-card-delete"
        aria-label={`Excluir composição ${comp.name}`} title="Excluir composição" onClick={onDelete}>
        <Trash2 size={14} aria-hidden="true" />
      </button>}
    </div>}
  </div>;
}
