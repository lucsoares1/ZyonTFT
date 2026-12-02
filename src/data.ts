import type { SeasonData, LiveSeasonSnapshot } from "./set19-types";
import bundled from "./generated/set19.json";
import { ACTIVE_SET_REVISION, activeCatalogStatus } from "./season-catalog.mjs";

export type Champion = {
  id: string;
  name: string;
  cost: number;
  role: string;
  trait: string;
  traits: string[];
  position: number;
  aliases?: string[];
};
export type Comp = {
  augmentSource?: string;
  pivot?: {
    carries?: string[];
    statistics?: PivotStatistics;
    family: string;
    build: string;
    difficulty: string;
    finalLevel: number;
    levels: PivotLevel[];
    goldSpend?: {
      levels: {level:number;rolling:number}[];
      rounds: {round:string;rolling?:number;xp?:number}[];
      averageRolls?: {level:number;rolling:number}[];
    };
    openers: string[];
    itemOrder: string[];
    opening?: {
      rounds: string[];
      pairs: boolean;
      highHealth: boolean;
      components: string[];
      counts?: Record<string, number>;
    };
    augments: string[];
    augmentFocus: string[];
    upgrades: string[];
    updatedAt: number;
  };
  tier?: string;
  conditions?: string[];
  strategy?: {
    damage: string[];
    tank: string[];
    rerollStages: { level: number; targets: string[] }[];
  };
  positions?: Record<string, number>;
  stars?: Partial<Record<string, number>>;
  placement?: "manual";
  id: string;
  name: string;
  subtitle: string;
  style: string;
  champions: string[];
  carry: string;
  color: string;
  description: string;
  items?: Partial<Record<string, string[]>>;
  boardItemTransfers?: {target: string; holder: string | null; temporary: boolean; held: boolean}[];
  source?: {
    name: string;
    url: string;
    checkedAt: string;
    patch: string;
    set: number;
  };
};
export type Performance = {games:number;average:number;top4?:number;winRate?:number;pickRate?:number};
export type PivotStatistics = {set:number;patch:string;ranks:string;region:string;made:number;since?:number;until?:number;source?:string;sourceUrl?:string;topItems?:string[];performance:Performance|null;itemBuilds:(Performance & {championId:string;items:string[];top4:number;winRate:number})[]};
export type PivotLevel = {
  level: number;
  units: string[];
  boards?: {units:string[];positions:Record<string,number>;average?:number;games?:number;roundWinRate?:number}[];
  rollingGold?: number;
  stage: string;
  swaps: { championId: string; replaces: string }[];
  variants: { championId: string; replaces: string }[][];
  economy: { reserve?: number; floor?: number; until?: string };
};
const bundledSeason = bundled as unknown as LiveSeasonSnapshot;
export const bundledCatalogStatus = activeCatalogStatus(bundledSeason);
export const initialComps: Comp[] = bundledCatalogStatus.snapshot.comps;
export const dataset = {
  set: bundledSeason.set,
  name: "Prismatic Tour",
  patch: bundledSeason.patch,
  checkedAt: bundledSeason.updatedAt.slice(0, 10).split("-").reverse().join("/"),
  revision: ACTIVE_SET_REVISION,
};
export const champions: Champion[] = [];
export const byId: Record<string, Champion> = {};
export const traitThresholds: Record<string, number[]> = {};
export const itemNames: Record<string, string> = {};
export type ItemDetail = {
  id: string;
  name: string;
  recipe: string[];
  category: string;
  desc: string;
  stats: string[];
};
export const allItems: ItemDetail[] = [];
export const itemById: Record<string, ItemDetail> = {};
export const allAugments: Record<string, { id: string; name: string; icon: boolean; unresolved?: boolean }> = {};
export const allTraits: SeasonData["traits"] = [];
export const pivotSnapshot = bundledCatalogStatus.snapshot;

const set19AssetRoot = "https://blitz-cdn.blitz.gg/blitz";
export const traitIcon = (name: string) => {
  const id = allTraits.find(t => t.name === name)?.id;
  return id ? `${set19AssetRoot}/tft/traits/light/${id}.webp` : "";
};
export const itemIcon = (id: string) => `${set19AssetRoot}/tft/items/set19/${id}.webp`;
export const augmentIcon = (id: string) => `${set19AssetRoot}/tft/augments/set19/${id}.webp`;

let appliedRevision: string | undefined;
export function applyCatalogData(value?: {data: SeasonData; patch: string; revision: string}) {
  if (!value || value.revision === appliedRevision) return;
  appliedRevision = value.revision;
  dataset.patch = value.patch;
  const { data } = value;
  champions.splice(0, champions.length, ...data.champions);
  allTraits.splice(0, allTraits.length, ...data.traits);
  allItems.splice(0, allItems.length, ...data.items);
  function replace<T>(target: Record<string, T>, entries: [string, T][]) {
    for (const key of Object.keys(target)) delete target[key];
    Object.assign(target, Object.fromEntries(entries));
  }
  replace(byId, data.champions.map(unit => [unit.id, unit]));
  replace(itemNames, data.items.map(item => [item.id, item.name]));
  replace(itemById, data.items.map(item => [item.id, item]));
  replace(traitThresholds, data.traits.map(trait => [trait.name, trait.breakpoints]));
  replace(allAugments, Object.entries(data.augments));
}
applyCatalogData({ data: bundledSeason.data, patch: bundledSeason.patch, revision: bundledSeason.updatedAt });
export const shops = Array.from({ length: 3 }, (_, index) =>
  champions.slice(index * 5, index * 5 + 5).map(champion => champion.id)
);
export const portrait = (id: string) => `${set19AssetRoot}/tft/champion_squares/set19/${id}.webp`;
export const splash = (id: string) => `${set19AssetRoot}/centered-tft/set19/${id}.webp`;
