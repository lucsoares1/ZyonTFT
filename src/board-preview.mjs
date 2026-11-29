import {boardPositions} from './planning.mjs';
import {planForLevel} from './level-planner.mjs';

export function boardPositionCaption(comp, {units = comp.champions, positions = comp.positions} = {}) {
  if (comp.style === "Personalizada") return "Posições do seu plano.";
  const source = comp.source?.name;
  const published = units.filter(id => Number.isInteger(positions?.[id]) && positions[id] >= 0 && positions[id] < 28).length;
  if (!source || !published) return "Posicionamento sugerido pelo Zyon.";
  if (published < units.length) return `Posicionamento de ${source}, complementado pelo Zyon.`;
  return `Posicionamento do guia ${source}.`;
}

// Presentation-only builders shared by every level/route surface.
// Preserve saved cells; never rebuild a published team from an empty position map.
export function plannedBoard(comp, catalog, plan, copies = {}) {
  const base = {
    ...comp,
    champions: [...plan.team.ids],
    carry: plan.team.carry || comp.carry,
    items: plan.equipment,
    stars: Object.fromEntries(plan.team.ids.map(id => [id,
      copies[id] >= 9 ? 3 : copies[id] >= 3 ? 2 : copies[id] > 0 ? 1 : 0,
    ])),
  };
  return {...base, positions: boardPositions(base, catalog)};
}

export function publishedBoard(comp, catalog, {level, units, positions: publishedPositions, swaps = [], context = {}}) {
  const plan = planForLevel(comp, catalog, {...context, level});
  const preview = plannedBoard(comp, catalog, plan, context.copies);
  const positions = publishedPositions || {...comp.positions};
  const items = {...preview.items};
  for (const {championId, replaces} of swaps) {
    if (!items[championId] && items[replaces]) items[championId] = items[replaces];
    delete items[replaces];
  }
  const base = {
    ...preview,
    champions: [...units],
    carry: units.includes(preview.carry) ? preview.carry : units.includes(comp.carry) ? comp.carry : units[0],
    positions,
    items: Object.fromEntries(units.filter(id => items[id]).map(id => [id, items[id]])),
    stars: Object.fromEntries(units.map(id => [id,
      context.copies?.[id] >= 9 ? 3 : context.copies?.[id] >= 3 ? 2 : context.copies?.[id] > 0 ? 1 : 0,
    ])),
  };
  return {...base, positions: boardPositions(base, catalog)};
}

export function publishedLevelRoute(comp, final = comp) {
  return [
    ...(comp.pivot?.levels || []).map(step => ({ level: step.level, units: step.boards?.[0]?.units ?? step.units })),
    { level: "final", units: final.champions },
  ];
}

export function nextBoardReturn(id, level, route) {
  if (!Number.isFinite(level)) return undefined;
  const next = route.filter(step => typeof step.level === "number" && step.level > level && step.units.includes(id))
    .reduce((earliest, step) => Math.min(earliest, step.level), Infinity);
  if (Number.isFinite(next)) return next;
  if (route.some(step => step.level === "final" && step.units.includes(id))) return "final";
}
