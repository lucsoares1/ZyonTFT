import { Check, Coins } from 'lucide-react';
import type { ReactNode } from 'react';
import { champions, portrait, traitIcon, type Champion } from './data';

export const championCosts = [...new Set(champions.map(champion => champion.cost))].sort((a, b) => a - b);

export function filterChampions(query: string, cost = 0, ids?: ReadonlySet<string>) {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  const search = normalize(query.trim());
  return champions.filter(champion =>
    (!cost || champion.cost === cost)
    && (!ids || ids.has(champion.id))
    && normalize([champion.name, ...champion.traits, ...(champion.aliases || [])].join(' ')).includes(search)
  ).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'pt-BR'));
}

export function ChampionCostGroups({ units, renderChampion }: {
  units: Champion[];
  renderChampion: (champion: Champion) => ReactNode;
}) {
  return championCosts.map(cost => {
    const group = units.filter(champion => champion.cost === cost);
    if (!group.length) return null;
    return (
      <section className="oc-cost-group" key={cost} data-cost={cost} aria-label={`Campeões de custo ${cost}`}>
        <header className="oc-cost-heading">
          <h3><Coins size={15}/><span>{cost}</span><span className="oc-cost-label">ouro</span></h3>
          <span>{group.length} {group.length === 1 ? 'campeão' : 'campeões'}</span>
        </header>
        <div className="oc-grid">{group.map(renderChampion)}</div>
      </section>
    );
  });
}

export function CatalogPortrait({ champion, marked }: { champion: Champion; marked: boolean }) {
  return (
    <span className={`oc-portrait cost-${champion.cost}`}>
      <img src={portrait(champion.id)} alt="" draggable={false}/>
      <span className="oc-unit-traits" aria-label={champion.traits.join(' · ')}>
        {champion.traits.map(trait => <img key={trait} src={traitIcon(trait)} alt={trait} title={trait}/>)}
      </span>
      {marked && <span className="oc-mark"><Check size={13}/></span>}
    </span>
  );
}
