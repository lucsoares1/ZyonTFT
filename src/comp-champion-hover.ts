import { createContext, type HTMLAttributes } from "react";

export const CompChampionHover = createContext<
  ((championId: string, compId: string, focusable?: boolean) => HTMLAttributes<HTMLElement>) | null
>(null);
