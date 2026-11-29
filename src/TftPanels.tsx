import { itemIcon } from "./data";
import { Crosshair, Minus, Plus, Star, Target, Timer } from "lucide-react";
import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { useBoardLevelMotion } from "./board-level-motion";
import "./board-level-motion.css";
import { createPortal } from "react-dom";
import {
  byId,
  portrait,
  itemById,
  itemNames,
  traitThresholds,
  traitIcon,
  type Comp,
  type PivotLevel,
} from "./data";
import { publishedLevelRoute, type BoardLevelRoute } from "./board-preview.mjs";
import { boardPositions } from "./planning.mjs";
import {traitCounts} from './level-planner.mjs';
import { CompChampionHover } from "./comp-champion-hover";
export { itemNames } from "./data";

function renderHighlightedText(text: string) {
  const parts = text.split(/(\+?\d+(?:,\d+)?%?(?:s\b)?)/g);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? <b key={idx}>{part}</b> : part,
  );
}

export function ItemTooltip({
  id,
  x,
  y,
  anchorTop = y,
  anchorBottom = y,
  compact = false,
  standaloneToken,
}: {
  id: string;
  x: number;
  y: number;
  anchorTop?: number;
  anchorBottom?: number;
  compact?: boolean;
  standaloneToken?: number;
}) {
  const standalone = standaloneToken !== undefined;
  const condensed = compact && !standalone;
  const tooltip = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<{left:number;top:number} | null>(null);
  useLayoutEffect(() => {
    const popup = tooltip.current;
    if (!popup) return;
    if (standalone) {
      let height = 0;
      let active = true;
      const resize = () => {
        const measured = popup.scrollHeight + 18;
        if (!active || measured === height) return;
        height = measured;
        void window.zyon?.itemTooltip?.({ type: "resize", token: standaloneToken, height });
      };
      resize();
      void document.fonts.ready.then(resize);
      return () => { active = false; };
    }
    const bounds = popup.getBoundingClientRect();
    const margin = 8;
    const spaceAbove = anchorTop - margin;
    const spaceBelow = innerHeight - anchorBottom - margin;
    const putAbove = spaceAbove >= bounds.height + margin ||
      (spaceBelow < bounds.height + margin && spaceAbove > spaceBelow);
    const top = putAbove ? anchorTop - bounds.height - margin : anchorBottom + margin;
    setPlacement({
      left: Math.max(margin, Math.min(innerWidth - margin - bounds.width, x - bounds.width / 2)),
      top: Math.max(margin, Math.min(innerHeight - margin - bounds.height, top)),
    });
  }, [id, x, anchorTop, anchorBottom, standalone, standaloneToken]);
  const info = itemById[id];
  if (!info) return null;
  const style: CSSProperties = standalone
    ? {left:'50%',top:8,bottom:'auto',maxHeight:'calc(100dvh - 16px)',overflow:'hidden'}
    : { ...placement, transform:'none', maxHeight:'calc(100dvh - 16px)', overflow:'auto' };
  return createPortal(
    <div
      ref={tooltip}
      className={condensed ? "zy-item-tooltip is-compact" : "zy-item-tooltip"}
      style={style}
      role="tooltip"
    >
      <header className="zy-item-tooltip-head">
        <span className="zy-item-tooltip-art"><img src={itemIcon(id)} alt="" /></span>
        <div className="zy-item-tooltip-meta">
          <strong>{info.name}</strong>
          {info.category && <span className="zy-item-tooltip-cat">{info.category}</span>}
        </div>
      </header>
      {(info.stats.length > 0 || info.recipe.length === 2) && (
        <div className="zy-item-tooltip-loadout">
          {info.stats.length > 0 && <dl className="zy-item-tooltip-stats" aria-label="Atributos">
            {info.stats.map((stat, index) => {
              const parts = stat.match(/^([+\-−]?\d[\d.,]*%?)\s+(.+)$/u);
              return parts
                ? <div key={index}><dt>{parts[2]}</dt><dd>{parts[1]}</dd></div>
                : <div key={index}><dt>{stat}</dt></div>;
            })}
          </dl>}
          {info.recipe.length === 2 && <div className="zy-item-tooltip-craft" role="group" aria-label="Receita">
            <span>Receita</span>
            {info.recipe.map((component, index) => (
              <img key={`${component}-${index}`} src={itemIcon(component)} alt={itemNames[component] || ""} />
            ))}
          </div>}
        </div>
      )}
      {info.desc && (condensed
        ? <p className="zy-item-tooltip-note">Efeito completo em Ver detalhes</p>
        : <div className="zy-item-tooltip-desc">
            {info.desc.split("\n").map((line, index) => <p key={index}>{renderHighlightedText(line)}</p>)}
          </div>)}
    </div>,
    document.body,
  );
}

export function Items({
  ids,
  className = "",
  compact = false,
  lazy = false,
  framed = false,
}: {
  ids: string[];
  className?: string;
  compact?: boolean;
  lazy?: boolean;
  framed?: boolean;
}) {
  const [tip, setTip] = useState<{
    id: string;
    x: number;
    y: number;
    anchorTop: number;
    anchorBottom: number;
  } | null>(null);
  const nativeTooltip=compact&&Boolean(window.zyon?.itemTooltip);
  useEffect(()=>{
    if(!nativeTooltip)return;
    if(tip)void window.zyon?.itemTooltip?.({type:'show',id:tip.id,x:tip.x});
    else void window.zyon?.itemTooltip?.({type:'hide'});
    return()=>{void window.zyon?.itemTooltip?.({type:'hide'});};
  },[nativeTooltip,tip]);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, [tip]);
  function inspect(image: HTMLElement, id: string) {
    if (!itemById[id]) return;
    const icon = image.getBoundingClientRect();
    const anchor = image.closest('.tft-hex')?.getBoundingClientRect() || icon;
    setTip({id, x:icon.left + icon.width / 2, y:icon.top, anchorTop:anchor.top, anchorBottom:anchor.bottom});
  }
  return (
    <span className={`equipment ${className}`}>
      {ids.map((id, index) => {
        const key = `${id}-${index}`;
        const hover = {
          onMouseEnter: (event: MouseEvent<HTMLElement>) => inspect(event.currentTarget, id),
          onMouseLeave: () => setTip(null),
        };
        const icon = (
          <img
            key={key}
            src={itemIcon(id)}
            alt={itemNames[id]}
            title={itemById[id] ? "" : itemNames[id]}
            draggable={false}
            loading={lazy ? "lazy" : undefined}
            tabIndex={className === "hex-equipment" ? 0 : undefined}
            onFocus={e => inspect(e.currentTarget, id)}
            onBlur={() => setTip(null)}
            onKeyDown={e => {
              if (e.key !== "Escape" || !tip) return;
              e.stopPropagation();
              setTip(null);
            }}
            {...(!framed && hover)}
          />
        );
        return framed ? <span key={key} className="library-item-frame" {...hover}>{icon}</span> : icon;
      })}
      {tip && !nativeTooltip && <ItemTooltip {...tip} compact={compact} />}
    </span>
  );
}
export function equipmentFor(comp: Comp, id: string) {
  return comp.items?.[id] || [];
}

export function PublishedBoardOptions({boards, selected, onSelect}: {
  boards: NonNullable<PivotLevel["boards"]>;
  selected: number;
  onSelect: (index: number) => void;
}) {
  return <div className="zy-transition-options" role="group" aria-label="Tabuleiros publicados para este nível">
    {boards.map((board, index) => (
      <button key={index} type="button" aria-pressed={index === selected} onClick={() => onSelect(index)}
        title={board.games ? `${board.games.toLocaleString("pt-BR")} tabuleiros` : undefined}>
        Opção {index + 1}
        {board.roundWinRate !== undefined && <span>{Math.round(board.roundWinRate * 100)}% de vitórias em rodadas</span>}
      </button>
    ))}
  </div>;
}

export function UnitStrip({
  comp,
  ids = comp.champions,
  showStars = false,
  focusable = true,
  lazy = false,
  framedItems = false,
}: {
  comp: Comp;
  ids?: string[];
  showStars?: boolean;
  focusable?: boolean;
  lazy?: boolean;
  framedItems?: boolean;
}) {
  const championHover = useContext(CompChampionHover);
  return (
    <div className={`lineup-strip ${showStars ? "has-target-stars" : ""}`}>
      {ids.map((id) => (
        <div
          className={`lineup-unit ${equipmentFor(comp, id).length ? "has-equipment" : ""}`}
          key={id}
          title={championHover ? undefined : byId[id]?.name}
        >
          {showStars && (
            <div className="lineup-stars">
              {comp.stars?.[id] === 3 && <Stars count={3} />}
            </div>
          )}
          <div className={`portrait-frame cost-${byId[id]?.cost || 1}`}
            {...(byId[id] && championHover?.(id, comp.id, focusable))}>
            <img src={portrait(id)} alt={byId[id]?.name} loading={lazy ? "lazy" : undefined} />
          </div>
          <div className="mini-equipment">
            <Items ids={equipmentFor(comp, id)} lazy={lazy} framed={framedItems} />
          </div>
          <span>{byId[id]?.name}</span>
        </div>
      ))}
    </div>
  );
}
export function Stars({ count = 0 }: { count?: number }) {
  return (
    <span className={`unit-stars ${count === 3 ? "gold-stars" : ""}`}>
      {Array.from({ length: count }, (_, i) => (
        <Star key={i} size={13} fill="currentColor" strokeWidth={2.5} />
      ))}
    </span>
  );
}
export function BoardPanel({
  comp,
  native = false,
  onCellClick,
  onUnitDrop,
  selectedCell,
  pinned = false,
  pointerEditing = false,
  traitProgress = false,
  levelView,
  levelRoute,
}: {
  comp: Comp;
  native?: boolean;
  onCellClick?: (cell: number) => void;
  onUnitDrop?: (id: string, cell: number) => void;
  selectedCell?: number;
  pinned?: boolean;
  pointerEditing?: boolean;
  traitProgress?: boolean;
  levelView?: number | string;
  levelRoute?: BoardLevelRoute;
}) {
  const championHover = useContext(CompChampionHover);
  const board = useRef<HTMLElement>(null);
  const gesture = useRef<{id:string;x:number;y:number;active:boolean;target:number|null}|null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<{id:string;target:number|null}|null>(null);
  const animateLevels = levelView !== undefined;
  const motion = useBoardLevelMotion(levelView, comp.id, levelRoute ?? publishedLevelRoute(comp));
  const traits = Object.entries(traitCounts(comp.champions,byId)).sort((a,b)=>b[1]-a[1]);
  const positions = new Map<number, string>(
    Object.entries(boardPositions(comp, byId)).map(([id, pos]) => [
      pos as number,
      id,
    ]),
  );
  return (
    <section
      ref={board}
      className={`tft-board-panel ${native ? "native-board-panel" : ""} ${pointerEditing ? "pointer-board" : ""} ${drag ? "is-moving-unit" : ""}`}
      data-animate-levels={animateLevels || undefined}
      aria-label="Preview do tabuleiro"
    >
      <div className="board-panel-heading">
        <div>
          <Crosshair size={15} />
          <strong>{comp.name}</strong>
        </div>
        <span>{comp.champions.length} unidades</span>
      </div>
      <div className="tft-board-content">
        <aside className="trait-stack">
          {traits.slice(0, 6).map(([trait, count]) => {
            return (
              <div
                className={`trait-line ${count >= (traitThresholds[trait]?.[0] || 99) ? "trait-active" : ""}`}
                key={trait}
              >
                <span className="trait-emblem">
                  <img src={traitIcon(trait)} alt="" />
                </span>
                  <b>{traitProgress?`${count} / ${traitThresholds[trait]?.find(threshold=>threshold>count)??traitThresholds[trait]?.at(-1)??count}`:count}</b>
                <span>{trait}</span>
              </div>
            );
          })}
          <div className="trait-divider" />
          {comp.champions.includes(comp.carry)&&<div className="trait-note">
            <Target size={13} />
            <span>
              Carry principal
              <br />
              <strong>{byId[comp.carry]?.name || comp.name}</strong>
            </span>
          </div>}
        </aside>
        <div className="tft-board-grid">
          <div className="tft-board-lattice" ref={motion.lattice}>
            {Array.from({ length: 4 }, (_, row) => (
              <div
                className={`tft-board-row ${row % 2 ? "shift-row" : ""}`}
                style={{ "--row": row } as CSSProperties}
                key={row}
              >
                {Array.from({ length: 7 }, (_, col) => {
                  const id = positions.get(row * 7 + col);
                  const cell = row * 7 + col;
                  const Cell = onCellClick ? "button" : "div";
                  const items = id ? equipmentFor(comp, id) : [];
                  return (
                    <Cell
                      className={`tft-hex ${id ? "occupied" : ""} ${id === comp.carry ? "carry-hex" : ""} ${selectedCell === cell ? "cell-selected" : ""} ${drag?.id===id ? "drag-origin" : ""} ${drag?.target===cell ? "drop-target" : ""}`}
                      data-board-cell={cell}
                      data-champion-id={id}
                      data-board-art={animateLevels && id ? `${comp.stars?.[id] ?? 0}:${items.join(",")}` : undefined}
                      key={col}
                      title={
                        id && championHover && !onCellClick ? undefined : id
                          ? `${byId[id]?.name}${
                              items.length
                                ? ` · ${items
                                    .map((item) => itemNames[item])
                                    .join(", ")}`
                                : ""
                            }`
                          : `Casa ${cell + 1}`
                      }
                      aria-label={
                        onCellClick
                          ? `Casa ${cell + 1}${id ? ` · ${byId[id]?.name}` : " · vazia"}`
                          : undefined
                      }
                      onClick={() => {if(suppressClick.current){suppressClick.current=false;return;}onCellClick?.(cell);}}
                      draggable={Boolean(!pointerEditing && onUnitDrop && id)}
                      onPointerDown={e=>{
                        if(!pointerEditing||!onUnitDrop||!id||e.button!==0)return;
                        suppressClick.current=false;
                        gesture.current={id,x:e.clientX,y:e.clientY,active:false,target:cell};
                        e.currentTarget.setPointerCapture(e.pointerId);
                      }}
                      onPointerMove={e=>{
                        const g=gesture.current;if(!g)return;
                        if(!g.active&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<7)return;
                        g.active=true;
                        const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-board-cell]');
                        const target=hit&&board.current?.contains(hit)?Number(hit.dataset.boardCell):null;
                        if(!drag||g.target!==target){g.target=target;setDrag({id:g.id,target});}
                      }}
                      onPointerUp={e=>{
                        const g=gesture.current;gesture.current=null;setDrag(null);
                        if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
                        if(g?.active){suppressClick.current=true;if(g.target!==null&&g.target!==cell)onUnitDrop?.(g.id,g.target);}
                      }}
                      onPointerCancel={()=>{if(!pointerEditing)return;gesture.current=null;setDrag(null);suppressClick.current=false;}}
                      onLostPointerCapture={()=>{if(gesture.current){gesture.current=null;setDrag(null);}}}
                      onDragStart={(e) => {
                        if (id) e.dataTransfer.setData("text/plain", id);
                      }}
                      onDragOver={(e) => {
                        if (onUnitDrop) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        onUnitDrop?.(
                          e.dataTransfer.getData("text/plain"),
                          cell,
                        );
                      }}
                    >
                      {(!id || animateLevels) && <span className="empty-hex" aria-hidden="true">{!id && pointerEditing && <Plus size={18}/>}</span>}
                      {id && (
                        <div className="board-unit-visual">
                          <div
                            className={`hex-portrait cost-${byId[id]?.cost || 1}`}
                            {...(!onCellClick && byId[id] && championHover?.(id, comp.id))}
                          >
                            <img src={portrait(id)} alt={byId[id]?.name} draggable={false} />
                          </div>

                          <span className="hex-unit-name">
                            {byId[id]?.name}
                          </span>
                          <Stars count={comp.stars?.[id]} />
                          <Items
                            ids={items}
                            className="hex-equipment"
                          />
                        </div>
                      )}
                      {drag?.target===cell&&drag.id!==id&&<span className="hex-drop-preview"><img src={portrait(drag.id)} alt="" draggable={false}/><span>{id?'Trocar posições':'Mover aqui'}</span></span>}
                    </Cell>
                  );
                })}
              </div>
            ))}
            {animateLevels && <div className="board-departure-layer" ref={motion.ghosts} aria-hidden="true" inert />}
          </div>
          {animateLevels && <div className="board-level-changes" role="status">
            {motion.changes?.entering.length ? <span data-change="enter"><Plus size={12} aria-hidden="true" /><strong>Entram</strong> {motion.changes.entering.map(id => byId[id]?.name || id).join(", ")}</span> : null}
            {motion.changes?.leaving.length ? <span data-change="leave"><Minus size={12} aria-hidden="true" /><strong>Saem</strong> {motion.changes.leaving.map(id => byId[id]?.name || id).join(", ")}</span> : null}
            {motion.changes?.bench.map(({id, returns}) => <span key={id} data-change="bench">
              <Timer size={12} aria-hidden="true" /><strong>Guarde {byId[id]?.name || id}</strong> · volta no Nv. {returns}
            </span>)}
            {motion.changes?.moving ? <span data-change="move"><strong>Reposicionamento</strong> {motion.changes.moving === 1 ? "1 peça" : `${motion.changes.moving} peças`}</span> : null}
            {motion.changes && !motion.changes.entering.length && !motion.changes.leaving.length && !motion.changes.bench.length && !motion.changes.moving &&
              <span data-change="move">Mesma equipe e posições</span>}
          </div>}
          {comp.boardItemTransfers?.some(transfer => transfer.temporary || transfer.held) &&
            <ul className="board-item-holders">
              {comp.boardItemTransfers.filter(transfer => transfer.temporary || transfer.held).map(({target, holder}) =>
                <li key={target}>{holder
                  ? <>{byId[holder]?.name} segura itens para <strong>{byId[target]?.name}</strong></>
                  : <>Itens de <strong>{byId[target]?.name}</strong> sem transferência nesta etapa</>}
                </li>
              )}
            </ul>}
        </div>
      </div>
      <div className="board-panel-footer">
        <span>{native || pinned ? "Plano fixado" : "Plano local"}</span>
        <span>
          {comp.placement === "manual"
            ? "Posições do seu plano"
            : "Posições sugeridas"}{" "}
          · traits sem bônus
        </span>
      </div>
    </section>
  );
}
