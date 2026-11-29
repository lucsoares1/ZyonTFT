export {};
declare global {
  type OverlayTooltipContent =
    | { kind: "item"; id: string; token: number }
    | { kind: "champion"; id: string; compId: string; token: number };

  interface Window {
    zyon?: {
      getUpdate: () => Promise<any>;
      updateAction: (action: 'check'|'download'|'install') => Promise<any>;
      onUpdate: (callback: (state: any) => void) => () => void;
      set19Pin?: (id: string | null) => Promise<{ pinned?: string | null; error?: string }>;
      set19Catalog?: (action: "get" | "refresh" | "manual") => Promise<import("./set19-types").PreviewStatus | null>;
      getCatalog: () => Promise<any>;
      refreshCatalog: (force?: boolean) => Promise<any>;
      chooseBuild: (id: string) => Promise<boolean>;
      chooseComp: (id: string) => Promise<boolean>;
      onBuild: (callback: (change: {id:string;revision:number;comp?:any}) => void) => () => void;
      getState: () => Promise<any>;
      saveGraphics: (patch: Partial<{ graphicsMode: import("./graphics-preferences").GraphicsMode; customCursor: boolean }>) => Promise<{ graphicsMode: import("./graphics-preferences").GraphicsMode; customCursor: boolean } | null>;
      itemTooltip: {
        (action: { type: "get" }): Promise<OverlayTooltipContent | null>;
        (action: { type: "show" | "hide" | "resize"; kind?: "item" | "champion"; id?: string; x?: number; height?: number; token?: number }): Promise<boolean>;
      };
      onItemTooltip: (callback:(item:OverlayTooltipContent|null)=>void) => () => void;
      editPlan: (action: any) => Promise<any>;
      commitPlan: (comp: any) => Promise<any>;
      onPlan: (callback: (change: any) => void) => () => void;
      syncPersonalComps?: (owner: string, changes: import("./usePersonalComps").PersonalCompChange[]) => Promise<{ rows?: import("./usePersonalComps").PersonalCompRow[]; error?: string }>;
      getSocial: () => Promise<any>;
      socialAction: (action: any) => Promise<any>;
      onSocial: (callback: (state: any) => void) => () => void;
      onSocialOpen: (callback: () => void) => () => void;
      getFixture: () => Promise<any>;
      publish: (state: any) => Promise<any>;
      gameAction: (action: {
        type: string;
        compId: string | null;
        delta?: number;
        id?: string;
        value?: string | boolean;
      }) => Promise<any>;
      setOverlay: (enabled: boolean) => Promise<boolean>;
      overlayAction: (action: {type:'toggle'|'open'|'close'|'pin'|'unpin'|'hidePanels'|'openMain'|'summaryToggle'|'details'|'library'|'setPresentation'|'layoutReady';panel?:'comp'|'champions'|'duo'|'status';value?:'floating'|'integrated';reducedMotion?:boolean}) => Promise<any>;
      targetAction: (action: {list:'buy'|'requests';type:'set'|'remove'|'toggle';id:string;goal?:1|3|9;priority?:0|1|2}) => Promise<any>;
      setReader: (enabled: boolean) => Promise<boolean>;
      displays: () => Promise<any[]>;
      captureCalibration: () => Promise<any>;
      minimize: () => void;
      close: () => void;
      onState: (callback: (state: any) => void) => () => void;
      onLauncherPointer?: (callback: (inside: boolean) => void) => () => void;
      onGame: (callback: (state: any) => void) => () => void;
      onShop: (callback: (state: any) => void) => () => void;
      onDetection: (callback: (data: any) => void) => () => void;
      onOverlay: (callback: (enabled: boolean) => void) => () => void;
      onReader: (callback: (enabled: boolean) => void) => () => void;
    };
  }
}
