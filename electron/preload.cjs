const { contextBridge, ipcRenderer } = require("electron");
const listen = (channel, callback) => {
  const handler = (_event, value) => callback(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};
let launcherPointerInside = false;
ipcRenderer.on('launcher:pointer', (_event, inside) => {
  launcherPointerInside = inside;
});
contextBridge.exposeInMainWorld("zyon", {
  getUpdate: () => ipcRenderer.invoke('update:get'),
  updateAction: (action) => ipcRenderer.invoke('update:action', action),
  onUpdate: (callback) => listen('update:changed', callback),
  set19Pin: (id) => ipcRenderer.invoke("catalog:set19-pin", id),
  set19Catalog: (action) => ipcRenderer.invoke("catalog:set19", action),
  getCatalog: () => ipcRenderer.invoke("catalog:get"),
  refreshCatalog: (force = false) =>
    ipcRenderer.invoke("catalog:refresh", force),
  chooseBuild: (id) => ipcRenderer.invoke("guide:build", id),
  chooseComp: (id) => ipcRenderer.invoke('guide:comp', id),
  onBuild: (callback) => listen("guide:build", callback),
  getState: () => ipcRenderer.invoke("state:get"),
  saveGraphics: (patch) => ipcRenderer.invoke("graphics:save", patch),
  editPlan: (action) => ipcRenderer.invoke("plan:edit", action),
  commitPlan: (comp) => ipcRenderer.invoke("plan:commit", comp),
  onPlan: (callback) => listen("plan:changed", callback),
  getSocial: () => ipcRenderer.invoke("social:get"),
  syncPersonalComps: (owner, changes) => ipcRenderer.invoke('personal-comps:sync', owner, changes),
  socialAction: (action) => ipcRenderer.invoke("social:action", action),
  onSocial: (callback) => listen("social:update", callback),
  onSocialOpen: (callback) => listen("social:open", callback),
  getFixture: () => ipcRenderer.invoke("fixture:get"),
  publish: (state) => ipcRenderer.invoke("state:publish", state),
  gameAction: (action) => ipcRenderer.invoke("game:action", action),
  setOverlay: (enabled) => ipcRenderer.invoke("overlay:set", enabled),
  overlayAction: (action) => ipcRenderer.invoke('overlay:action', action),
  onLauncherPointer: (callback) => {
    callback(launcherPointerInside);
    return listen('launcher:pointer', callback);
  },
  itemTooltip: (action) => ipcRenderer.invoke('item-tooltip:action', action),
  onItemTooltip: (callback) => listen('item-tooltip:changed', callback),
  targetAction: (action) => ipcRenderer.invoke('shop:target', action),
  setReader: (enabled) => ipcRenderer.invoke("reader:set", enabled),
  displays: () => ipcRenderer.invoke("displays:get"),
  captureCalibration: () => ipcRenderer.invoke('calibration:capture'),
  minimize: () => ipcRenderer.send("window:minimize"),
  close: () => ipcRenderer.send("window:close"),
  onState: (callback) => listen("state:update", callback),
  onGame: (callback) => listen("game:update", callback),
  onShop: (callback) => listen('shop:update', callback),
  onDetection: (callback) => listen("reader:data", callback),
  onOverlay: (callback) => listen("overlay:status", callback),
  onReader: (callback) => listen("reader:status", callback),
});
