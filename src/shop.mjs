export const normalizeName = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

// Full snapshots and the small shop stream share a revision so delayed
// renderer replies cannot restore a badge after a purchase or reroll.
export function mergeOverlaySnapshot(previous,next){
  return (previous?.shopRevision||0)>(next?.shopRevision||0)
    ? {...next,slots:previous.slots,shopRect:previous.shopRect,shopCards:previous.shopCards,shopRevision:previous.shopRevision,shopCapturedAt:previous.shopCapturedAt,shopLatencyMs:previous.shopLatencyMs}
    : next;
}
export function mergeShopUpdate(previous,next){
  return previous&&(next.shopRevision||0)>=(previous.shopRevision||0)?{...previous,...next}:previous;
}

export function shopCardRect(shopRect,shopCards,index){
  if(!Number.isInteger(index)||index<0||index>=5)return null;
  const valid=rect=>rect&&['x','y','width','height'].every(key=>Number.isFinite(rect[key]))&&rect.x>=0&&rect.y>=0&&rect.width>0&&rect.height>0&&rect.x+rect.width<=1.001&&rect.y+rect.height<=1.001;
  const detected=shopCards?.[index];
  if(valid(detected))return detected;
  if(!valid(shopRect))return null;
  const slotWidth=shopRect.width/5;
  return {x:shopRect.x+slotWidth*(index+.025),y:shopRect.y,width:slotWidth*.94,height:shopRect.height*.975};
}

// Preserve all five positions, including duplicates and sold/empty slots.
export function matchShop(slots, selected) {
  const wanted = new Set(selected);
  return Array.from({ length: 5 }, (_, i) => {
    const slot = slots[i];
    const id = typeof slot === "string" ? slot : slot?.id;
    const confidence = typeof slot === "object" ? (slot?.confidence ?? 0) : 1;
    return {
      index: i,
      id: id || null,
      highlighted: Boolean(id && confidence >= 0.88 && wanted.has(id)),
    };
  });
}

const shopNameIndexes = new WeakMap();

function shopIndex(champions) {
  const previous = shopNameIndexes.get(champions);
  if (previous && previous.first === champions[0]) return previous;
  const aliases = new Map();
  for (const champion of champions) {
    for (const name of new Set([champion.name, champion.id, ...(champion.aliases || [])].map(normalizeName))) {
      if (!name) continue;
      const candidates = aliases.get(name) || [];
      candidates.push(champion);
      aliases.set(name, candidates);
    }
  }
  const index = { first: champions[0], aliases };
  shopNameIndexes.set(champions, index);
  return index;
}

export function shopAmbiguousNames(champions) {
  return [...shopIndex(champions).aliases].filter(([, candidates]) => candidates.length > 1).map(([alias]) => alias);
}

export function recognizeNames(rawSlots, champions) {
  const { aliases } = shopIndex(champions);
  return Array.from({ length: 5 }, (_, i) => {
    const words = String(rawSlots[i] ?? "").split(/\r?\n/).map(normalizeName).filter(Boolean);
    for (const word of words) {
      const candidates = aliases.get(word) || [];
      const matchingTraits = candidates.length > 1 ? candidates.filter(candidate =>
        candidate.traits?.some(trait => words.includes(normalizeName(trait)) &&
          candidates.every(other => other === candidate || !other.traits?.includes(trait)))) : candidates;
      const champion = matchingTraits.length === 1 ? matchingTraits[0] : null;
      if (champion) return { id: champion.id, confidence: 1, traits: [...(champion.traits || [])] };
      if (candidates.length > 1) break;
    }
    return { id: null, confidence: 0, traits: [] };
  });
}

export function validateRect(rect) {
  return (
    rect &&
    ["x", "y", "width", "height"].every((key) => Number.isFinite(rect[key])) &&
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.width >= 0.2 &&
    rect.height >= 0.02 &&
    rect.x + rect.width <= 1.001 &&
    rect.y + rect.height <= 1.001
  );
}
