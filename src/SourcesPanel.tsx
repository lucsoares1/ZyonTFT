import { useState } from 'react';
import {ExternalLink,RotateCw} from 'lucide-react';
import {BoardPanel} from './TftPanels';
import type {Comp, PivotLevel} from './data';

const sources = [
  { name: 'Blitz', url: 'https://blitz.gg/tft/set19/comps', priority:'Principal' },
  { name: 'MetaTFT', url: 'https://www.metatft.com/comps', priority:'Secundária' },
  { name: 'PivotTFT', url: 'https://www.pivottft.com/comps/', priority:'Terceira fonte' },
];

type Opening = NonNullable<PivotLevel['boards']>[number] & { label: string };

export function SourcesPanel({status,busy,onRefresh}:{status:any;busy:boolean;onRefresh:()=>void}){
  const snapshot = status.snapshot;
  const early: Opening[] = snapshot.earlyBoards || [];
  const [selected, setSelected] = useState(-1);
  const opening = early[selected];
  const board: Comp | undefined = opening && {
    id:'opening', name:opening.label, description:'', subtitle:'Blitz', style:'Abertura', color:'#c7aa65',
    champions:opening.units, carry:opening.units[0], positions:opening.positions, placement:'manual',
  };
  return <main className="sources-panel">
    <section>
      <h2>Fontes e atualização</h2>
      <p>Set {snapshot.edition.setNumber}. Os tiers e as estatísticas seguem a fonte e o patch de cada composição.</p>
      {status.error && <p role="status">{status.error} Catálogo local disponível.</p>}
      <dl>
        {sources.map(source => {
          const info = status.providers?.find((entry:{name:string}) => entry.name === source.name);
          return <div key={source.name}>
            <dt><a href={source.url} target="_blank" rel="noreferrer">{source.name}<ExternalLink size={14}/></a></dt>
            <dd>{source.priority}{info ? ` · ${info.count} builds` : ' · Sem comps do Set 19'}</dd>
            {info?.fetchedAt && <dd>Consulta em {new Date(info.fetchedAt).toLocaleString('pt-BR')}</dd>}
            {info?.error && <dd role="status">{info.error}{info.count ? ' Catálogo local disponível.' : ''}</dd>}
          </div>;
        })}
      </dl>
      <button onClick={onRefresh} disabled={busy||!window.zyon}><RotateCw size={15}/>{busy?'Atualizando…':'Atualizar agora'}</button>
    </section>
    {early.length > 0 && <section>
      <h2>Aberturas Blitz</h2>
      <label>Equipe inicial <select value={selected} onChange={event=>setSelected(Number(event.target.value))}>
        <option value={-1}>Escolher tabuleiro</option>
        {early.map((entry,index)=><option key={index} value={index}>{entry.label}</option>)}
      </select></label>
      {board && <BoardPanel comp={board}/>}
    </section>}
  </main>;
}
