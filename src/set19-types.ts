import type { Champion, Comp, ItemDetail, PivotStatistics } from "./data";

export type SeasonData = {
  champions: Champion[];
  traits: { id: string; name: string; description: string; breakpoints: number[]; tierStyles: number[] }[];
  items: ItemDetail[];
  augments: Record<string, { id: string; name: string; icon: boolean }>;
};

export type SeasonProvider = {
  fetchedAt: string;
  comps: Comp[];
  championStatistics: Record<string, PivotStatistics>;
};
export type LiveSeasonSnapshot = {
  set: number;
  patch: string;
  updatedAt: string;
  data: SeasonData;
  sources: Partial<Record<"Blitz" | "MetaTFT", SeasonProvider>>;
};
