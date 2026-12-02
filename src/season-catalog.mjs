import { mergePartnerChampionStatistics } from "./partner-catalog.mjs";

/** @type {{items: {id: string, tier: string}[], augments: {id: string, tier: string}[]}} */
const tiers = { items: [], augments: [] };

export function activeCatalogStatus(snapshot, errors = {}) {
  const names = ["Blitz", "MetaTFT"];
  const { Blitz, MetaTFT } = snapshot.sources;
  return {
    data: snapshot.data,
    error: errors.catalog || null,
    providers: names.map(name => ({
      name,
      fetchedAt: snapshot.sources[name]?.fetchedAt,
      count: snapshot.sources[name]?.comps.length || 0,
      error: errors[name] || null,
    })),
    snapshot: {
      edition: { setNumber: snapshot.set, patch: snapshot.patch },
      fetchedAt: snapshot.updatedAt,
      comps: names.flatMap(name => snapshot.sources[name]?.comps || []),
      tiers,
      championStatistics: mergePartnerChampionStatistics(Blitz?.championStatistics, MetaTFT?.championStatistics),
      earlyBoards: Blitz?.earlyBoards || [],
    },
  };
}

export const ACTIVE_SET_REVISION = "set19-live";

export const compatiblePlan = (comp, catalog) =>
  Array.isArray(comp?.champions) && comp.champions.every(id => Object.hasOwn(catalog, id)) &&
  Object.hasOwn(catalog, comp.carry);
