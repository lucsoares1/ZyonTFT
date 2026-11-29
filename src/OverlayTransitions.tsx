import { useState } from 'react';
import { ArrowRight, Crosshair, Minus, Plus, Timer } from 'lucide-react';
import { byId, portrait, type Comp } from './data';
import { boardConstructionLevel, boardPositionCaption, nextBoardReturn, publishedBoard, publishedLevelRoute } from './board-preview.mjs';
import type { LevelContext } from './level-planner.mjs';
import { BoardPanel, Items, PublishedBoardOptions, Stars, equipmentFor } from './TftPanels';

function TransitionRoster({ ids, comp }: { ids: string[]; comp?: Comp }) {
  return <ul className="zy-transition-roster">
    {ids.filter(id => byId[id]).map(id => (
      <li key={id}>
        <img className={`cost-${byId[id].cost}`} src={portrait(id)} alt="" draggable={false} />
        {comp && <Stars count={comp.stars?.[id]} />}
        <strong>{byId[id].name}</strong>
        {comp && equipmentFor(comp, id).length > 0 && <Items ids={equipmentFor(comp, id)} />}
      </li>
    ))}
  </ul>;
}

export function OverlayTransitions({ comp, reference, context }: {
  comp: Comp;
  reference?: Comp;
  context?: Partial<LevelContext>;
}) {
  const guide = comp.pivot ? comp : reference?.pivot ? reference : undefined;
  const levels = guide?.pivot?.levels || [];
  const [level, setLevel] = useState<number | 'final'>(levels[1]?.level ?? levels[0]?.level ?? 'final');
  const [alternative, setAlternative] = useState(-1);
  const index = levels.findIndex(stage => stage.level === level);
  const stage = levels[index];
  const previous = index < 0 ? levels.at(-1) : levels[index - 1];
  const options = stage?.variants || [];
  const swaps = options[alternative];
  const board = stage?.boards?.[Math.max(alternative,0)];
  const units = stage
    ? board?.units || stage.units.map(id => swaps?.find(swap => swap.replaces === id)?.championId || id)
    : comp.champions;
  const preview = stage ? publishedBoard(guide || comp, byId, { level: stage.level, units, positions:board?.positions, swaps, context }) : comp;
  const entering = previous ? units.filter(id => !previous.units.includes(id)) : [];
  const route = publishedLevelRoute(guide || comp, comp);
  const departures = previous ? (previous.boards?.[0]?.units ?? previous.units).filter(id => !units.includes(id)) : [];
  const bench = stage ? departures.filter(id => nextBoardReturn(id, stage.level, route) !== undefined) : [];
  const leaving = departures.filter(id => !bench.includes(id));
  const flex = (guide?.pivot?.upgrades || []).filter(id => byId[id] && !comp.champions.includes(id));
  const construction = boardConstructionLevel(guide || comp, route);
  const phase = stage && construction !== undefined && stage.level >= construction ? (stage.level === construction ? ' · Núcleo montado' : ' · Ajustes finais') : '';
  const title = stage ? `Nível ${stage.level}${phase}` : 'Equipe final';
  const economy = stage?.economy;

  function choose(next: number | 'final') {
    setLevel(next);
    setAlternative(-1);
  }

  return (
    <div className="zy-transition-flow">
      <header className="zy-transition-heading">
        <h2>Transições da equipe</h2>
        <p>{levels.length > 0 ? 'Veja quem entra, quem sai e quem fica com os itens em cada etapa.' : 'Este plano tem apenas a equipe final.'}</p>
        {guide && guide !== comp && <p>As etapas seguem o guia original. Final mostra o seu plano.</p>}
      </header>
      {levels.length > 0 && <nav className="zy-transition-levels" aria-label="Etapa da transição">
        {levels.map(entry => <button key={entry.level} type="button" aria-label={`Nível ${entry.level}`}
          aria-pressed={stage?.level === entry.level} onClick={() => choose(entry.level)}>
          <strong>{entry.level}</strong>{entry.stage && <small>{entry.stage}</small>}
        </button>)}
        <button type="button" aria-pressed={!stage} onClick={() => choose('final')}>Final</button>
      </nav>}
      <section className="zy-transition-stage" aria-label={title}>
        <header className="zy-transition-stage-title">
          <h3>{title}</h3>
          <p role="status">
            {stage?.stage && <span>Rodada {stage.stage}</span>}
            {previous && <span>Após o nível {previous.level}</span>}
            {economy?.reserve !== undefined && <span>Reserva {economy.reserve} ouro</span>}
            {economy?.reserve === undefined && economy?.floor !== undefined && <span>Limite {economy.floor} ouro</span>}
            {swaps && <span>Alternativa {alternative + 1}</span>}
            {stage?.rollingGold !== undefined && <span>{stage.rollingGold} ouro em rolagens na amostra</span>}
          </p>
        </header>
        {previous && (entering.length > 0 || leaving.length > 0 || bench.length > 0 ? (
          <div className="zy-transition-deltas">
            {entering.length > 0 && <section><h4><Plus size={14} /> Entram</h4><TransitionRoster ids={entering} /></section>}
            {bench.length > 0 && <section><h4><Timer size={14} /> Guarde no banco</h4><TransitionRoster ids={bench} /></section>}
            {leaving.length > 0 && <section><h4><Minus size={14} /> Saem</h4><TransitionRoster ids={leaving} /></section>}
          </div>
        ) : <p className="zy-transition-note">Mesmos campeões da etapa anterior.</p>)}
        {options.length > 0 && <div className="zy-transition-options" role="group" aria-label="Alternativas desta etapa">
          <button type="button" aria-pressed={alternative < 0} onClick={() => setAlternative(-1)}>Guia</button>
          {options.map((option, optionIndex) => <button type="button" key={optionIndex}
            aria-pressed={alternative === optionIndex} onClick={() => setAlternative(optionIndex)}>
            {option.map(swap => <span key={swap.replaces}>{byId[swap.replaces]?.name || swap.replaces}<ArrowRight size={12} />{byId[swap.championId]?.name || swap.championId}</span>)}
          </button>)}
        </div>}
        {(stage?.boards?.length ?? 0) > 1 && <PublishedBoardOptions boards={stage!.boards!} selected={Math.max(alternative,0)} onSelect={setAlternative}/>}
        <section className="zy-transition-lineup">
          <h4>Equipe e itens</h4>
          <TransitionRoster ids={preview.champions} comp={preview} />
        </section>
        <section className="zy-transition-board" aria-label="Posicionamento da etapa">
          <h4><Crosshair size={14} /> Posicionamento</h4>
          <BoardPanel comp={preview} native levelView={`${level}:${alternative}`} levelRoute={route} />
          <p className="zy-transition-note">{boardPositionCaption(stage ? guide || comp : comp, stage ? {units, positions:board?.positions || {}} : undefined)}</p>
        </section>
        {!stage && flex.length > 0 && <section className="zy-transition-lineup">
          <h4>Opções para a equipe final</h4><TransitionRoster ids={flex} />
        </section>}
      </section>
    </div>
  );
}
