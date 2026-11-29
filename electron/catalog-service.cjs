const fs = require("node:fs/promises");
const path = require("node:path");
const { createPivotService } = require("./pivot-service.cjs");
const catalog = require("../src/generated/catalog.json");
const registry = require("../src/generated/pivot-registry.json");
const { traits } = require("../src/generated/workspace.json");

let bundled = {};
try { bundled = require("../src/generated/partner-catalog.json"); } catch (error) {
  if (error.code !== "MODULE_NOT_FOUND") throw error;
}

const blitzBase = "https://data.v2.iesdev.com/api/v1/query_objects/prod/tft";
const metaBase = "https://api-hc.metatft.com/tft-comps-api";
const unitColumns = "unit_api_name,tier,nb_games,pick_rate,avg_placement,top_4_percent,top_1_percent,top_items";
const ttl = 6 * 60 * 60 * 1000;

async function publicJson(fetcher, url, limit = 12_000_000) {
  const response = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  if (Number(response.headers.get("content-length")) > limit) throw Error("Resposta grande demais.");
  const body = await response.text();
  if (body.length > limit) throw Error("Resposta grande demais.");
  return JSON.parse(body);
}

function createCatalogService(folder, { fetcher = fetch } = {}) {
  const pivot = createPivotService(folder, { fetcher });
  const logic = import("../src/partner-catalog.mjs");
  const validation = import("../src/comp-catalog.mjs");
  const sources = Object.fromEntries(["Blitz","MetaTFT"].map(name => [name, {snapshot: bundled[name], error: null, pending: null, lastAttempt: 0}]));
  function cacheFile(name) { return path.join(folder, `catalog-${name.toLowerCase()}-v1.json`); }
  async function validate(snapshot, name) {
    const { TFT_PATCH } = await logic;
    const { validateComps } = await validation;
    if (snapshot?.source !== name || !Number.isFinite(Date.parse(snapshot.fetchedAt)) || Date.parse(snapshot.fetchedAt) > Date.now() + 86_400_000 ||
        !Array.isArray(snapshot.comps) || snapshot.comps.length < 10 || snapshot.comps.some(comp => comp.source?.name !== name))
      throw Error("Catálogo incompatível ou incompleto.");
    validateComps(snapshot.comps, catalog.champions, registry.items, {set:18, patch:TFT_PATCH});
    const ids = new Set(catalog.champions.map(unit => unit.id));
    const items = new Set(registry.items.map(item => item.id));
    if (Object.entries(snapshot.championStatistics || {}).some(([id, stats]) => !ids.has(id) || stats.source !== name || stats.patch !== TFT_PATCH ||
        !Array.isArray(stats.topItems) || stats.topItems.length > 20 || stats.topItems.some(item => !items.has(item)))) throw Error("Estatísticas incompatíveis.");
    return snapshot;
  }
  const ready = Promise.all(Object.keys(sources).map(async name => {
    try {
      const cached = await validate(JSON.parse(await fs.readFile(cacheFile(name), "utf8")), name);
      if (!sources[name].snapshot || Date.parse(cached.fetchedAt) >= Date.parse(sources[name].snapshot.fetchedAt)) sources[name].snapshot = cached;
    } catch { /* First launch and stale caches use the bundled snapshot. */ }
  }));

  async function fetchBlitz(previous) {
    const { normalizeBlitz, NETWORK_PATCH } = await logic;
    const patch = await publicJson(fetcher, blitzBase + "/patch_info?patch_type=latest", 64_000);
    if (!patch.data?.some(entry => entry.patch === NETWORK_PATCH && entry.patch_type === "latest")) {
      // Keep the supported Set 18 catalogue when the game enters a new set.
      throw Error("O patch atual do Blitz exige atualização do acervo do Zyon.");
    }
    const query = new URLSearchParams({region:"WORLD",rank:"PLATINUM+",mode:"RANKED",patch:NETWORK_PATCH});
    const boardQuery = new URLSearchParams(query);
    boardQuery.set("portal","ALL");
    const [main, units, early] = await Promise.all([
      publicJson(fetcher, blitzBase + "/analyzed_comps?" + boardQuery),
      publicJson(fetcher, blitzBase + "/unit_stats?" + query + "&columns=" + encodeURIComponent(unitColumns)).catch(() => null),
      publicJson(fetcher, blitzBase + "/early_comps?" + boardQuery).catch(() => null),
    ]);
    const snapshot = normalizeBlitz(main, units, early, catalog, registry, traits, new Date().toISOString());
    if (!units?.data?.length && previous) snapshot.championStatistics = previous.championStatistics;
    if (!early?.data?.length && previous) snapshot.earlyBoards = previous.earlyBoards;
    return snapshot;
  }

  async function fetchMeta(previous) {
    const { normalizeMeta, metaListing } = await logic;
    const [main, units] = await Promise.all([
      publicJson(fetcher, metaBase + "/comps_data"),
      publicJson(fetcher, metaBase + "/unit_items_processed").catch(() => null),
    ]);
    const listing = metaListing(main);
    const pending = Object.values(listing.cluster_details).map(row => row.Cluster).filter(Number.isSafeInteger);
    const details = {};
    const deadline = Date.now() + 25_000;
    await Promise.all(Array.from({length:5}, async () => {
      while (pending.length && Date.now() < deadline) {
        const id = pending.shift();
        try {
          details[id] = await publicJson(fetcher, metaBase + "/comp_details?" + new URLSearchParams({comp:String(id), cluster_id:String(listing.cluster_id)}), 2_000_000);
        } catch { /* Keep the last compatible detail where available. */ }
      }
    }));
    const snapshot = normalizeMeta(main, details, units, catalog, registry, traits, new Date().toISOString());
    const oldById = new Map(previous?.comps.map(comp => [comp.id, comp]));
    for (const comp of snapshot.comps) {
      const id = comp.id.slice("s18-meta-".length);
      const old = oldById.get(comp.id);
      if (old && String(details[id]?.results?.cluster) !== id && JSON.stringify(old.champions) === JSON.stringify(comp.champions)) {
        comp.positions = old.positions;
        for (const key of ["levels","openers","opening","augments","goldSpend"]) comp.pivot[key] = old.pivot[key];
      }
    }
    if (!Object.keys(snapshot.championStatistics).length && previous) snapshot.championStatistics = previous.championStatistics;
    return snapshot;
  }

  async function refreshProvider(name, force) {
    const entry = sources[name];
    if (entry.pending) return entry.pending;
    if (Date.now() - entry.lastAttempt < 60_000 || (!force && Date.now() - Date.parse(entry.snapshot?.fetchedAt) < ttl)) return;
    entry.lastAttempt = Date.now();
    entry.pending = (async () => {
      try {
        const fetchSource = name === "Blitz" ? fetchBlitz : fetchMeta;
        const next = await validate(await fetchSource(entry.snapshot), name);
        if (entry.snapshot && next.comps.length < entry.snapshot.comps.length * .75) throw Error("Resposta incompleta. Mantido o último catálogo.");
        const file = cacheFile(name);
        await fs.mkdir(folder, {recursive:true});
        await fs.writeFile(file + ".tmp", JSON.stringify(next));
        await fs.rename(file + ".tmp", file);
        entry.snapshot = next;
        entry.error = null;
      } catch (error) {
        entry.error = error.message;
      } finally { entry.pending = null; }
    })();
    return entry.pending;
  }

  async function status() {
    const { unifyCatalog } = await logic;
    return unifyCatalog(await pivot.get(), sources);
  }
  return {
    get: async () => { await ready; return status(); },
    refresh: async (force = false) => {
      await ready;
      await Promise.all([pivot.refresh(force), ...Object.keys(sources).map(name => refreshProvider(name, force))]);
      return status();
    },
  };
}
module.exports = { createCatalogService };
