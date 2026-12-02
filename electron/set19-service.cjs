const fs = require("node:fs/promises");
const path = require("node:path");
const blitz = "https://data.v2.iesdev.com/api/v1/query_objects/prod/tft";
const meta = "https://api-hc.metatft.com/tft-comps-api";
const dictionary = "https://utils.iesdev.com/static/json/tftTest/set19/pt_br";
const set = 19;
const urls = { Blitz: "https://blitz.gg/tft/set19/comps", MetaTFT: "https://www.metatft.com/comps" };
function liveEdition(blitzPatch) {
  const next = /^17\.([1-9]\d*)$/.exec(blitzPatch);
  if (blitzPatch === "16.24") return { set, patch: "19.1", blitzPatch, urls };
  if (next && Number(next[1]) <= 12) return { set, patch: `19.${Number(next[1]) + 1}`, blitzPatch, urls };
  throw Error("Patch fora do catálogo do Set 19.");
}
const ttl = 5 * 60_000;
let bundled = null;
try { bundled = require("../src/generated/set19.json"); } catch (error) {
  if (error.code !== "MODULE_NOT_FOUND") throw error;
}

function validId(id) { return /^[A-Za-z0-9_]{1,100}$/.test(id); }
const plain = value => String(value || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
const itemCategories = { basic: "Componente", spatula: "Espátula", component: "Componente", normal: "Completo", radiant: "Radiante", artifact: "Artefato", support: "Suporte", emblem: "Emblema", consumable: "Consumível" };

function dictionaries(units, traits, items, augments, englishUnits, previousUnits) {
  const traitsById = Object.fromEntries(Object.entries(traits).filter(([id, row]) => validId(id) && row.name && Array.isArray(row.bonuses)));
  const traitList = Object.entries(traitsById).map(([id, row]) => {
    const bonuses = row.bonuses.filter(bonus => Number.isInteger(bonus.needed) && bonus.needed > 0);
    return {
      id, name: row.name, description: plain(row.description),
      breakpoints: bonuses.map(bonus => bonus.needed),
      tierStyles: bonuses.map(bonus => bonus.style),
    };
  });
  const previousById = new Map((previousUnits || []).map(unit => [unit.id, unit]));
  const champions = Object.entries(units).flatMap(([id, unit]) => {
    const names = [...new Set([...(unit.origin || []), ...(unit.class || [])].map(key => traitsById[key]?.name).filter(Boolean))];
    if (!validId(id) || /HeroAugment/i.test(id) || !unit.name || !Number.isInteger(unit.cost) || unit.cost < 1 || unit.cost > 7 || !names.length) return [];
    const ranged = unit.stats?.offense?.range >= 3;
    const variant = id === "DA_AkaliKDA19" ? "K/DA" : id === "DA_Akali_TrueDamage19" ? "True Damage" : null;
    const fallbackAliases = englishUnits ? [] : previousById.get(id)?.aliases || [];
    const aliases = [...new Set([unit.name, englishUnits?.[id]?.name, ...fallbackAliases].filter(Boolean))];
    const name = variant ? `${unit.name} (${variant})` : unit.name;
    return [{id, name, aliases: aliases.filter(alias => alias !== name), cost: unit.cost, role: ranged ? "Retaguarda" : "Linha de frente",
      trait: names[0], traits: names, position: ranged ? 24 : 3}];
  }).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, "pt-BR"));
  const itemList = Object.entries(items).flatMap(([id, row]) => validId(id) && row.name ? [{
    id, name: row.name, recipe: (row.buildsFrom || []).filter(key => validId(key) && Object.hasOwn(items, key)),
    category: itemCategories[row.kind] || "Especial", desc: plain(row.description), stats: [],
  }] : []);
  const augmentList = Object.fromEntries(Object.values(augments).flatMap(tier => Object.entries(tier)
    .filter(([id, row]) => validId(id) && row.name).map(([id, row]) => [id, {id, name: row.name, icon: true}])));
  if (champions.length < 60 || traitList.length < 20 || itemList.length < 50 || Object.keys(augmentList).length < 30)
    throw Error("Dicionários do Set 19 incompletos.");
  return { champions, traits: traitList, items: itemList, augments: augmentList };
}

function createSet19Service(folder, { fetcher = fetch } = {}) {
  const filename = path.join(folder, "catalog-set19-live-v1.json");
  const normalizers = import("../src/partner-catalog.mjs");
  const validation = import("../src/comp-catalog.mjs");
  let cache = bundled, pending = null, lastAttempt = 0, errors = {};
  const ready = fs.readFile(filename, "utf8").then(async raw => {
    const value = JSON.parse(raw);
    if (value.set !== set || value.patch !== liveEdition(value.blitzPatch).patch || !value.data?.champions?.length ||
        !Object.keys(value.sources || {}).length || !Number.isFinite(Date.parse(value.updatedAt))) return;
    await Promise.all(Object.values(value.sources).map(snapshot => check(snapshot, value.data, liveEdition(value.blitzPatch))));
    if (!cache?.blitzPatch || Date.parse(value.updatedAt) >= Date.parse(cache.updatedAt)) cache = value;
  }).catch(() => {});
  const request = async url => {
    const response = await fetcher(url, { signal: AbortSignal.timeout(12_000), redirect: "error" });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const data = await response.text();
    if (data.length > 10_000_000) throw Error("Resposta muito grande.");
    return JSON.parse(data);
  };
  async function check(snapshot, data, season) {
    const { validateComps } = await validation;
    if (snapshot.comps.length < 10 || snapshot.comps.some(comp => comp.source.name !== snapshot.source))
      throw Error("Lista de composições incompleta.");
    validateComps(snapshot.comps, data.champions, data.items, season);
    return snapshot;
  }
  const get = () => ({ snapshot: cache, errors });
  async function refresh(force = false) {
    await ready;
    if (pending) return pending;
    if (Date.now() - lastAttempt < (force ? 30_000 : ttl)) return get();
    lastAttempt = Date.now();
    pending = (async () => {
      const fetchedAt = new Date().toISOString();
      let season;
      try {
        const info = await request(`${blitz}/patch_info?patch_type=latest`);
        season = liveEdition(info.data?.find(entry => entry.patch_type === "latest")?.patch);
      } catch (error) {
        errors = { Blitz: error.message };
        return get();
      }
      const previous = cache?.patch === season.patch ? cache.sources : {};
      let data = cache?.data;
      let dictionaryError;
      try {
        const [units, traits, items, augments, english] = await Promise.all([
          ...["units", "traits", "items", "augments"].map(name => request(`${dictionary}/${name}`)),
          request(dictionary.replace("/pt_br", "/en_us") + "/units").catch(() => null),
        ]);
        data = dictionaries(units, traits, items, augments, english, data?.champions);
      }
      catch (error) { dictionaryError = error.message; }
      if (!data) { errors = { catalog: dictionaryError }; return get(); }
      const { normalizeBlitz, normalizeMeta, metaListing } = await normalizers;
      const query = new URLSearchParams({ region: "WORLD", rank: "PLATINUM+", mode: "RANKED", portal: "ALL", patch: season.blitzPatch });
      const unitQuery = new URLSearchParams(query);
      unitQuery.delete("portal");
      unitQuery.set("columns", "unit_api_name,tier,nb_games,pick_rate,avg_placement,top_4_percent,top_1_percent,top_items");
      const registry = { items: data.items, augments: data.augments };
      const catalog = { champions: data.champions };
      const results = await Promise.allSettled([
        (async () => {
          const [main, units, early] = await Promise.all([
            request(`${blitz}/analyzed_comps?${query}`),
            request(`${blitz}/unit_stats?${unitQuery}`).catch(() => null),
            request(`${blitz}/early_comps?${query}`).catch(() => null),
          ]);
          const snapshot = normalizeBlitz(main, units, early, catalog, registry, data.traits, fetchedAt, season);
          if (!Object.keys(snapshot.championStatistics).length) snapshot.championStatistics = previous.Blitz?.championStatistics || {};
          if (!early) snapshot.earlyBoards = previous.Blitz?.earlyBoards || [];
          return check(snapshot, data, season);
        })(),
        (async () => {
          const [main, unitFeed] = await Promise.all([
            request(`${meta}/comps_data`),
            request(`${meta}/unit_items_processed`).catch(() => null),
          ]);
          const listing = metaListing(main, season.set);
          const queue = Object.values(listing.cluster_details).map(row => row.Cluster).filter(Number.isSafeInteger);
          const details = {};
          const deadline = Date.now() + 25_000;
          await Promise.all(Array.from({length: 5}, async () => {
            while (queue.length && Date.now() < deadline) {
              const id = queue.shift();
              try {
                const value = await request(`${meta}/comp_details?comp=${id}&cluster_id=${listing.cluster_id}`);
                if (value.tft_set === "TFTSet19" && Number(value.cluster_id) === listing.cluster_id) details[id] = value;
              } catch { /* Keep the previous detail for the same composition when possible. */ }
            }
          }));
          const snapshot = normalizeMeta(main, details, unitFeed, catalog, registry, data.traits, fetchedAt, season);
          const oldComps = new Map(previous.MetaTFT?.comps.map(comp => [comp.id, comp]));
          for (const comp of snapshot.comps) {
            const old = oldComps.get(comp.id);
            if (!details[comp.id.slice("s19-meta-".length)] && old && JSON.stringify(comp.champions) === JSON.stringify(old.champions)) {
              comp.positions = old.positions;
              for (const key of ["levels", "openers", "opening", "goldSpend"]) comp.pivot[key] = old.pivot[key];
            }
          }
          if (!Object.keys(snapshot.championStatistics).length) snapshot.championStatistics = previous.MetaTFT?.championStatistics || {};
          return check(snapshot, data, season);
        })(),
      ]);
      const sources = {};
      errors = dictionaryError ? { catalog: dictionaryError } : {};
      for (const [index, name] of ["Blitz", "MetaTFT"].entries()) {
        const result = results[index];
        if (result.status === "fulfilled") sources[name] = result.value;
        else {
          errors[name] = result.reason.message;
          if (previous[name]) {
            try { sources[name] = await check(previous[name], data, season); }
            catch { /* The refreshed dictionaries no longer match this source. */ }
          }
        }
      }
      if (!Object.keys(sources).length) return get();
      try { await Promise.all(Object.values(sources).map(snapshot => check(snapshot, data, season))); }
      catch { return get(); }
      cache = { set: season.set, patch: season.patch, blitzPatch: season.blitzPatch, updatedAt: fetchedAt, data, sources };
      try {
        await fs.mkdir(folder, {recursive:true});
        await fs.writeFile(filename + ".tmp", JSON.stringify(cache));
        await fs.rename(filename + ".tmp", filename);
      } catch { /* Fresh data is still available for this session. */ }
      return get();
    })().finally(() => { pending = null; });
    return pending;
  }
  return { get: async () => { await ready; return get(); }, refresh };
}
module.exports = { createSet19Service };
