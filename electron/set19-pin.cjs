const { mkdirSync, readFileSync, renameSync, writeFileSync } = require("node:fs");
const path = require("node:path");

function createSet19Pin(folder, mergeStatistics) {
  const filename = path.join(folder, "overlay-set19-v1.json");
  let pin;
  try { pin = JSON.parse(readFileSync(filename, "utf8")); } catch { /* First launch. */ }
  let catalog;
  function setCatalog(value) {
    if (!value || value.set !== 19 || catalog?.snapshot === value) return;
    const sources = [value.sources.Blitz, value.sources.MetaTFT].filter(Boolean);
    catalog = {
      snapshot: value,
      comps: sources.flatMap(source => source.comps),
      statistics: mergeStatistics(value.sources.Blitz?.championStatistics, value.sources.MetaTFT?.championStatistics),
    };
  }
  function current(owner) {
    if (!owner || owner !== pin?.owner || !catalog) return undefined;
    const fresh = catalog.comps.find(comp => comp.id === pin.id);
    if (fresh) return fresh;
    const archived = pin.comp;
    if (archived?.id !== pin.id || archived.source?.set !== 19 || !Array.isArray(archived.champions)) return undefined;
    const roster = new Set(catalog.snapshot.data.champions.map(unit => unit.id));
    return roster.has(archived.carry) && archived.champions.every(id => roster.has(id)) ? archived : undefined;
  }
  function suppressShop(owner) {
    return Boolean(owner && owner === pin?.owner);
  }
  function update(owner, id) {
    if (!owner || (id !== null && !catalog?.comps.some(comp => comp.id === id))) return false;
    if (id === null && pin?.owner !== owner) return true;
    const next = id ? { owner, id, comp:catalog.comps.find(comp => comp.id === id) } : null;
    try {
      mkdirSync(folder, { recursive: true });
      writeFileSync(filename + ".tmp", JSON.stringify(next));
      renameSync(filename + ".tmp", filename);
    } catch { return false; }
    pin = next;
    return true;
  }
  function project(state) {
    const comp = current(state.social?.user?.id);
    if (!comp) return state;
    const activeCatalog = catalog.comps.includes(comp) ? catalog.comps : [comp, ...catalog.comps];
    return {
      ...state,
      pinned: comp.id, guideComp: comp, baseGuideComp: comp, comp, compName: comp.name,
      selected: comp.champions, slots: [],
      previewSeason: {
        data: catalog.snapshot.data,
        patch: catalog.snapshot.patch,
        revision: catalog.snapshot.updatedAt,
      },
      overlayPlans: {},
      shopTargets: {buy:[], requests:[], excludedBuy:[]},
      gameSession: {
        ...state.gameSession, purchases: [],
        context: { ...state.gameSession.context, copies: {}, contested: false },
      },
      saved: { ...state.saved, comps: activeCatalog, pinned:comp.id, active:comp.id, selected:comp.champions, overlayPlans:{} },
      championStatistics: catalog.statistics,
      catalogAugments: { comps: activeCatalog },
      catalogTiers: { items: [], augments: [] },
    };
  }
  return { setCatalog, current, update, project, suppressShop, idFor: owner => suppressShop(owner) ? pin.id : null };
}
module.exports = { createSet19Pin };
