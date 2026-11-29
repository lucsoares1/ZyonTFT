import { useId, useState } from "react";
import { ChevronDown, Coins, RefreshCw } from "lucide-react";
import type { Comp } from "./data";
import "./comp-gold-spend.css";

type Spend = NonNullable<NonNullable<Comp["pivot"]>["goldSpend"]>;
type Point = {label:string; rolling?:number; xp?:number};
const number = new Intl.NumberFormat("pt-BR", {maximumFractionDigits:1});
const series = [{key:"rolling", label:"Rolagens"}, {key:"xp", label:"Experiência"}] as const;

function SpendChart({title, points, peak, unit = "ouro"}: {title:string; points:Point[]; peak?:string; unit?:string}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const selected = hover ?? points.findIndex(point => point.label === peak);
  const active = points[selected];
  const keys = series.filter(line => points.some(point => point[line.key] !== undefined));
  const max = Math.max(1, ...points.flatMap(point => keys.map(line => point[line.key] ?? 0)));
  const step = Math.max(5, Math.ceil(max / 20) * 5);
  const ceiling = step * 4;
  const left = 34, right = 389, top = 12, bottom = 124;
  const x = (i:number) => points.length === 1 ? (left + right) / 2 : left + i * (right - left) / (points.length - 1);
  const y = (value:number) => bottom - value * (bottom - top) / ceiling;
  const labelStep = Math.ceil(points.length / 9);
  return <section className="zy-gold-chart" aria-label={title}>
    <header><h4>{title}</h4><span className="zy-gold-reading">{active ? active.label : unit}</span></header>
    <div className="zy-gold-legend">
      {keys.map(line => <span key={line.key} data-series={line.key}>{line.label}{active && <b>{active[line.key] === undefined ? "—" : number.format(active[line.key]!)}</b>}</span>)}
    </div>
    <svg viewBox="0 0 410 150" role="img" aria-labelledby={id}
      onPointerMove={event=>{
        const bounds = event.currentTarget.getBoundingClientRect();
        const pos = (event.clientX - bounds.left) / bounds.width * 410;
        setHover(Math.max(0, Math.min(points.length-1, Math.round((pos-left)/(right-left)*(points.length-1)))));
      }} onPointerLeave={()=>setHover(null)}>
      <title id={id}>{title} em {unit}. Valores na tabela abaixo.</title>
      <defs>{keys.map(line => <linearGradient id={`${id}-${line.key}`} key={line.key} data-series={line.key} x2="0%" y2="100%">
        <stop offset="0%" stopColor="var(--gold-series)" stopOpacity=".29"/>
        <stop offset="100%" stopColor="var(--gold-series)" stopOpacity=".015"/>
      </linearGradient>)}</defs>
      {Array.from({length:5}, (_, i) => <g key={i}>
        <line className="zy-gold-grid" x1={left} x2={right} y1={y(step*i)} y2={y(step*i)}/>
        <text x={left-6} y={y(step*i)+3} textAnchor="end">{step*i}</text>
      </g>)}
      {active && <line className="zy-gold-marker" x1={x(selected)} x2={x(selected)} y1={top} y2={bottom}/>}
      {keys.map(line => {
        const segments: {x:number;y:number}[][] = [];
        let current: {x:number;y:number}[] = [];
        points.forEach((point,i)=>{
          const value = point[line.key];
          if (value === undefined) { current = []; return; }
          if (!current.length) segments.push(current);
          current.push({x:x(i), y:y(value)});
        });
        const linePath = (segment:typeof current) => segment.map(({x,y},i)=>`${i?"L":"M"}${x},${y}`).join(" ");
        return <g key={line.key} data-series={line.key}>
          {segments.map((segment,i)=><path key={i} d={`${linePath(segment)} L${segment.at(-1)!.x},${bottom} L${segment[0].x},${bottom} Z`} fill={`url(#${id}-${line.key})`}/>)}
          <path d={segments.map(linePath).join(" ")} className="zy-gold-line"/>
          {points.map((point,i)=>point[line.key] !== undefined && <circle key={point.label} cx={x(i)} cy={y(point[line.key]!)} r={i===selected?4:points.length>14?1.5:2.8} data-current={i===selected || undefined}/>)}
        </g>;
      })}
      {points.map((point,i)=>(i===points.length-1 || i % labelStep === 0 && points.length-1-i>=labelStep) &&
        <text key={point.label} x={x(i)} y={143} textAnchor="middle">{point.label}</text>)}
    </svg>
    <details className="zy-gold-values">
      <summary>Ver valores <ChevronDown size={14} aria-hidden/></summary>
      <table><thead><tr><th>Etapa</th>{keys.map(line=><th key={line.key}>{line.label}</th>)}</tr></thead>
        <tbody>{points.map(point=><tr key={point.label}><th scope="row">{point.label}</th>{keys.map(line => <td key={line.key}>{point[line.key] === undefined ? "—" : number.format(point[line.key]!)}</td>)}</tr>)}</tbody>
      </table>
    </details>
  </section>;
}

export function CompGoldSpend({comp, reference}: {comp:Comp; reference?:Comp}) {
  const guide = comp.pivot ? comp : reference || comp;
  const steps = guide.pivot?.levels || [];
  // Previously saved Blitz plans can still contain the level-only series.
  const levels: Spend["levels"] = guide.pivot?.goldSpend?.levels ?? steps.flatMap(step =>
    step.rollingGold === undefined ? [] : [{level:step.level,rolling:step.rollingGold}]);
  const rounds = guide.pivot?.goldSpend?.rounds || [];
  const averageRolls = guide.pivot?.goldSpend?.averageRolls || [];
  const byLevel = levels.length ? levels : averageRolls;
  const unit = levels.length ? "ouro" : "rolagens";
  const max = Math.max(0, ...byLevel.map(level=>level.rolling));
  const peak = byLevel.filter(level=>max>0 && level.rolling===max);
  const rerollLevels = guide.strategy?.rerollStages.map(stage=>stage.level) || [];
  const styleLevel = /nível ([567])/.exec(guide.style)?.[1];
  const target = styleLevel || (rerollLevels.length ? rerollLevels.join(" / ") : undefined);
  const roundPeak = rounds.reduce<(typeof rounds)[number] | undefined>((best, round) =>
    (round.rolling ?? 0) > (best?.rolling ?? 0) ? round : best, undefined);
  return <section className="zy-comp-gold" aria-label="Gasto de ouro da composição">
    <header className="zy-gold-heading">
      <div><h3><Coins size={18} aria-hidden/> Gasto de ouro</h3><p>{guide.name}{guide !== comp ? " · Guia original" : ""}</p></div>
      {guide.source && <span>{guide.source.name} · Patch {guide.source.patch}</span>}
    </header>
    {peak.length > 0 ? <div className="zy-gold-peak">
      <div className="zy-gold-peak-label"><RefreshCw size={17} aria-hidden/><strong>{peak.length === 1 ? "Pico de rolagens" : "Empate no pico de rolagens"}</strong></div>
      <div className="zy-gold-peak-result"><span>{peak.map(entry=>`Nv. ${entry.level}`).join(" / ")}</span><span><b>{number.format(max)}</b> {levels.length ? "de ouro" : "rolagens em média"}</span></div>
    </div> : target && <div className="zy-gold-peak">
      <div className="zy-gold-peak-label"><RefreshCw size={17} aria-hidden/><strong>Nível indicado para rolagem</strong></div>
      <div className="zy-gold-peak-result"><span>Nv. {target}</span></div>
    </div>}
    {byLevel.length > 0 || rounds.length > 0 ? <>
      <div className="zy-gold-charts">
        {byLevel.length > 0 && <SpendChart key={guide.id + ":levels"} title={levels.length ? "Ouro em rolagens por nível" : "Média de rolagens por nível"} unit={unit} points={byLevel.map(entry=>({label:`Nv. ${entry.level}`, rolling:entry.rolling}))} peak={peak[0] && `Nv. ${peak[0].level}`}/>}
        {rounds.length > 0 && <SpendChart key={guide.id + ":rounds"} title="Gasto por rodada" points={rounds.map(entry=>({...entry,label:entry.round}))} peak={roundPeak?.round}/>}
      </div>
      <p className="zy-gold-footnote">{averageRolls.length > 0 && !levels.length ? "O MetaTFT informa a quantidade média de rolagens. O gasto em ouro e a série por rodada não estão disponíveis." : "Valores observados na amostra do guia. O gasto da sua partida pode variar."}</p>
    </> : <p className="zy-gold-footnote">Esta composição não tem dados publicados de gasto de ouro.</p>}
  </section>;
}
