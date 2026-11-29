import type {Comp, Champion} from './data';
import type {LevelContext, LevelPlan} from './level-planner.mjs';
export function plannedBoard(comp: Comp, catalog: Record<string, Champion>, plan: LevelPlan, copies?: Record<string, number>): Comp;
export function boardPositionCaption(comp: Comp, options?: {units?: string[]; positions?: Record<string, number>}): string;
export function publishedBoard(comp: Comp, catalog: Record<string, Champion>, options: {level: number; units: string[]; positions?: Record<string, number>; swaps?: {championId: string; replaces: string}[]; context?: Partial<LevelContext>}): Comp;

export type BoardLevelRoute = { level: number | "final"; units: string[] }[];
export function publishedLevelRoute(comp: Comp, final?: Comp): BoardLevelRoute;
export function nextBoardReturn(id: string, level: number, route: BoardLevelRoute): number | undefined;
export function boardConstructionLevel(comp: Comp, route?: BoardLevelRoute): number | undefined;
