import type { Champion, Comp, ItemDetail, PivotStatistics } from "./data";

export type PreviewData = {
  champions: Champion[];
  traits: { id: string; name: string; description: string; breakpoints: number[]; tierStyles: number[] }[];
  items: ItemDetail[];
  augments: Record<string, { id: string; name: string; icon: boolean }>;
};

export type PreviewProvider = {
  fetchedAt: string;
  comps: Comp[];
  championStatistics: Record<string, PivotStatistics>;
};
export type PreviewStatus = {
  snapshot: { set: number; patch: string; updatedAt: string; data: PreviewData; sources: Partial<Record<"Blitz" | "MetaTFT", PreviewProvider>> } | null;
  errors: Record<string, string>;
};
