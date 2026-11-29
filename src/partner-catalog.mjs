export const NETWORK_PATCH = "16.23";
export const TFT_PATCH = "18.7";
export const NETWORK_SOURCES = ["Blitz", "MetaTFT"];
export const SOURCE_URLS = { Blitz: "https://blitz.gg/tft/comps", MetaTFT: "https://www.metatft.com/comps" };

const ranks = "PLATINUM+";
const region = "WORLD";
const tiers = ["S", "A", "B", "C", "D"];
const array = value => Array.isArray(value) ? value : [];
const unique = ids => [...new Set(ids)];
const percent = value => Number.isFinite(value) && value >= 0 && value <= 1 ? value : undefined;
const average = value => Number.isFinite(value) && value >= 1 && value <= 8 ? value : undefined;
const games = value => Number.isSafeInteger(value) && value > 0 ? value : undefined;
const stage = value => typeof value === "string" && /^[1-7][.-][1-7]$/.test(value) ? value.replace(".", "-") : "";
const LIVE_SEASON = { set: 18, patch: TFT_PATCH, blitzPatch: NETWORK_PATCH };
const sourceInfo = (name, fetchedAt, season) => ({
  name, url: season.urls?.[name] || SOURCE_URLS[name], set: season.set, patch: season.patch, checkedAt: fetchedAt.slice(0, 10),
});
const slug = value => typeof value === "string" && /^[a-z0-9_-]{1,80}$/.test(value) ? value.replaceAll("_", "-") : null;

function lookups(catalog, registry, traitCatalog) {
  return {
    units: new Map(catalog.champions.map(unit => [unit.id, unit])),
    items: new Set(registry.items.map(item => item.id)),
    augments: registry.augments,
    traits: new Map(traitCatalog.map(trait => [trait.id, trait.name])),
  };
}

function measuredBoard(units, positions, sample = {}) {
  return {
    units, positions, average: average(sample.avg_placement ?? sample.avg),
    games: games(sample.nb_boards ?? sample.count), roundWinRate: percent(sample.round_winrate ?? sample.win),
  };
}

function validPositions(rows, units) {
  const used = new Set();
  const positions = {};
  for (const [id, cell] of rows) {
    if (units.includes(id) && !Object.hasOwn(positions, id) && Number.isInteger(cell) && cell >= 0 && cell < 28 && !used.has(cell)) {
      positions[id] = cell;
      used.add(cell);
    }
  }
  return positions;
}

function blitzPositions(rows, units) {
  return validPositions(array(rows).map(row => [row.unit_api_name, row.board_position]), units);
}

function metaPositions(detail, units) {
  const choices = [];
  for (const id of units) for (const position of array(detail?.positioning?.units?.[id]?.positions)) {
    const match = /^cell_([1-9]|1[0-9]|2[0-8])$/.exec(position.cell);
    if (!match || !games(position.count)) continue;
    const idx = Number(match[1]) - 1;
    // MetaTFT's sampled board starts at the back row, Zyon at the front.
    choices.push([id, (3 - Math.floor(idx / 7)) * 7 + idx % 7, position.count]);
  }
  return validPositions(choices.sort((a, b) => b[2] - a[2]), units);
}

function classify(label, finalLevel) {
  const reroll = /^(?:lvl |roll_)([567])$/.exec(label);
  if (reroll) return `Slow roll · nível ${reroll[1]}`;
  if (/^fast[ _](8|9|10)$/i.test(label)) return `Fast ${label.split(/[ _]/)[1]}`;
  return finalLevel >= 9 ? "Fast 9" : "Fast 8";
}

function completeComp({id, name, tier, style, units, carries, positions, items, stars, levels, augments, carousel, sample, source, ranks, finalLevel, fetchedAt, goldSpend}) {
  const carry = carries.find(id => units.includes(id)) || units[0];
  const reroll = [1,2,3].map(cost => ({ level: cost + 4, targets: units.filter(id => stars[id] === 3 && sample.units.get(id).cost === cost) })).filter(step => step.targets.length);
  const dated = Math.floor(Date.parse(fetchedAt) / 1000);
  return {
    id, name, tier, style, carry, champions: units, positions, items, stars, color: "#c7aa65", placement: "manual",
    subtitle: source.name, description: `Composição publicada pelo ${source.name}.`, source,
    strategy: { damage: carries, tank: [], rerollStages: reroll },
    // Shared guide fields retain their original storage name for saved plans.
    pivot: {
      family: id, build: name, difficulty: "", finalLevel, levels, goldSpend,
      carries, openers: unique(levels.filter(step => step.level <= 5).flatMap(step => step.units)),
      itemOrder: [], opening: {rounds: [], pairs: false, highHealth: false, components: carousel},
      augments, augmentFocus: [], upgrades: [], updatedAt: dated,
      statistics: {set: source.set, patch: source.patch, ranks, region, made: dated, performance: sample.performance, itemBuilds: []},
    },
  };
}

function levelRows(groups, stages, adapt, rolling = {}) {
  return Array.from({length: 9}, (_, i) => i + 2).flatMap(level => {
    const boards = array(groups[level]).map(adapt).filter(Boolean).slice(0, 4);
    const round = stage(stages[level]);
    return boards.length || round ? [{
      level, stage: round, units: boards[0]?.units || [], boards,
      swaps: [], variants: [], economy: {},
      rollingGold: Number.isFinite(rolling[level]) && rolling[level] >= 0 ? rolling[level] : undefined,
    }] : [];
  });
}

function safeItems(values, known) {
  return array(values).filter(id => known.has(id)).slice(0, 3);
}

function blitzGoldSpend(strategy) {
  const gold = value => Number.isFinite(value) && value >= 0 ? value : undefined;
  const levels = Array.from({length:10}, (_, index) => index + 1).flatMap(level => {
    const rolling = gold(strategy?.level_rolling_gold?.[level]);
    return rolling === undefined ? [] : [{level, rolling}];
  });
  const xp = strategy?.round_leveling_gold || {};
  const rolling = strategy?.round_rolling_gold || {};
  const byRound = new Map();
  for (const key of [...Object.keys(xp), ...Object.keys(rolling)]) {
    const round = stage(key);
    if (!round) continue;
    const values = byRound.get(round) || {round};
    values.xp ??= gold(xp[key]);
    values.rolling ??= gold(rolling[key]);
    if (values.xp !== undefined || values.rolling !== undefined) byRound.set(round, values);
  }
  return {levels, rounds:[...byRound.values()].sort((a,b)=>a.round.localeCompare(b.round))};
}

function metaGoldSpend(detail) {
  const averageRolls = Array.from({length:10}, (_, index) => index + 1).flatMap(level => {
    const sample = detail?.rerolls?.[level];
    // MetaTFT displays rerolls / matches. The feed does not include the cost.
    if (!Number.isSafeInteger(sample?.rerolls) || sample.rerolls < 0 || !games(sample.matches)) return [];
    return [{level, rolling:sample.rerolls / sample.matches}];
  });
  return {levels:[], rounds:[], averageRolls};
}

export function normalizeBlitz(feed, unitFeed, earlyFeed, catalog, registry, traitCatalog, fetchedAt, season = LIVE_SEASON) {
  const keys = lookups(catalog, registry, traitCatalog);
  const rows = array(feed?.data);
  if (rows.length < 10 || rows.some(row => row.patch !== season.blitzPatch)) throw Error("Blitz retornou comps fora do patch suportado.");
  const adaptBoard = board => {
    const units = unique(array(board?.units).map(unit => unit.name).filter(id => keys.units.has(id)));
    return units.length ? measuredBoard(units, blitzPositions(board.units_positions, units), board) : null;
  };
  const comps = rows.flatMap(row => {
    const key = slug(row.comp_id);
    const unitsById = new Map(array(row.units).filter(unit => keys.units.has(unit.name)).map(unit => [unit.name, unit]));
    const units = [...unitsById.keys()];
    const carries = array(row.carry_units).filter(id => unitsById.has(id));
    if (!key || !units.length || units.length > 12) return [];
    const items = Object.fromEntries([...unitsById].map(([id, unit]) => [id, safeItems(unit.items, keys.items)]).filter(([, list]) => list.length));
    const stars = Object.fromEntries([...unitsById].filter(([, unit]) => [1,2,3].includes(unit.star_level)).map(([id, unit]) => [id, unit.star_level]));
    const label = array(row.tags).find(tag => /^(?:fast_|roll_)/.test(tag)) || "";
    const finalLevel = label === "fast_10" ? 10 : Math.min(10, Math.max(5, units.length));
    const stats = row.stats || {};
    const name = unique(String(row.name ?? "").split(/\s+/).flatMap(id => keys.traits.get(id) || keys.units.get(id)?.name || [])).join(" · ") || keys.units.get(carries[0] || units[0]).name;
    return [completeComp({
      id: `s${season.set}-blitz-${key}`, name: name.slice(0, 100), tier: tiers[stats.tier - 1], units, carries, items, stars, finalLevel,
      style: classify(label, finalLevel), positions: blitzPositions(row.units_positions, units),
      goldSpend: blitzGoldSpend(row.strategy),
      levels: levelRows(row.variations?.levels || {}, row.strategy?.level_stage || {}, adaptBoard, row.strategy?.level_rolling_gold),
      augments: unique(array(row.augments).filter(id => Object.hasOwn(keys.augments,id))), carousel: safeItems(row.carousel_priority, keys.items),
      sample: {units: keys.units, performance: games(stats.nb_games) && average(stats.avg_placement) ? {
        games: stats.nb_games, average: stats.avg_placement, top4: percent(stats.top_4_percent), winRate: percent(stats.top_1_percent), pickRate: percent(stats.pick_rate),
      } : null},
      source: sourceInfo("Blitz", fetchedAt, season), ranks, fetchedAt,
    })];
  });
  const championStatistics = {};
  for (const unit of array(unitFeed?.data)) {
    const id = unit.unit_api_name;
    if (!keys.units.has(id) || !games(unit.nb_games) || !average(unit.avg_placement)) continue;
    championStatistics[id] = {
      set: season.set, patch: season.patch, ranks, region, made: Math.floor(Date.parse(fetchedAt) / 1000), source: "Blitz", sourceUrl: season.urls?.Blitz || SOURCE_URLS.Blitz,
      tier: tiers[unit.tier - 1], performance: {games: unit.nb_games, average: unit.avg_placement, pickRate: percent(unit.pick_rate), top4: percent(unit.top_4_percent), winRate: percent(unit.top_1_percent)},
      itemBuilds: [], topItems: unique(array(unit.top_items).filter(id => keys.items.has(id))).slice(0, 20),
    };
  }
  const earlyBoards = array(earlyFeed?.data).filter(row => row.patch === season.blitzPatch).flatMap(row => {
    const board = adaptBoard({...row,...row.stats});
    return board ? [{...board, label: board.units.map(id => keys.units.get(id).name).join(" · ")}] : [];
  });
  return {source: "Blitz", fetchedAt, comps, championStatistics, earlyBoards};
}

export function metaListing(feed, set = 18) {
  const listing = feed?.results?.data;
  if (listing?.tft_set !== `TFTSet${set}` || !Number.isSafeInteger(listing.cluster_id) || Object.keys(listing.cluster_details || {}).length < 10)
    throw Error("MetaTFT retornou um conjunto incompatível ou incompleto.");
  return listing;
}

export function normalizeMeta(feed, details, unitFeed, catalog, registry, traitCatalog, fetchedAt, season = LIVE_SEASON) {
  const listing = metaListing(feed, season.set);
  const keys = lookups(catalog, registry, traitCatalog);
  const comps = Object.values(listing.cluster_details).flatMap(row => {
    if (!Number.isSafeInteger(row.Cluster)) return [];
    const detail = details[row.Cluster]?.results;
    const validDetail = String(detail?.cluster) === String(row.Cluster) ? detail : null;
    const units = unique(String(row.units_string || "").split(/,\s*/).filter(id => keys.units.has(id)));
    if (!units.length || units.length > 12 || !average(row.overall?.avg)) return [];
    const named = array(row.name);
    const carries = unique([...named.filter(n => n.type === "unit").map(n => n.name), ...array(row.builds).map(b => b.unit)]).filter(id => units.includes(id)).slice(0, 3);
    const name = unique(named.flatMap(n => keys.traits.get(n.name) || keys.units.get(n.name)?.name || [])).join(" · ") || keys.units.get(carries[0] || units[0]).name;
    const levelGroups = {};
    for (let level = 4; level <= 10; level++)
      levelGroups[level] = [...array(validDetail?.early_options?.[level]).slice(0, 3), ...array(validDetail?.options?.[level]).slice(0, 4)];
    const stages = Object.fromEntries(array(validDetail?.levels).map(l => [l.level, `${l.stage}-${l.round}`]));
    const adaptBoard = board => {
      const ids = unique(String(board.units_list ?? board.unit_list ?? "").split("&").filter(id => keys.units.has(id)));
      return ids.length ? measuredBoard(ids, {}, board) : null;
    };
    const items = {};
    for (const build of array(row.builds)) {
      if (!units.includes(build.unit) || Object.hasOwn(items, build.unit)) continue;
      const loadout = safeItems(build.buildName, keys.items);
      if (loadout.length) items[build.unit] = loadout;
    }
    const stars = Object.fromEntries(array(row.stars).filter(id => units.includes(id)).map(id => [id,3]));
    const finalLevel = Math.max(5, Math.min(10, units.length));
    const value = row.overall.avg;
    return [completeComp({
      id: `s${season.set}-meta-${row.Cluster}`, name: name.slice(0,100), tier: tiers[[4.2,4.4,4.6,4.8].filter(cut => value >= cut).length],
      goldSpend: metaGoldSpend(validDetail),
      style: classify(row.levelling, finalLevel), units, carries, finalLevel, items, stars, positions: metaPositions(validDetail, units),
      levels: levelRows(levelGroups, stages, adaptBoard), carousel: safeItems(array(validDetail?.first_carousel).map(item=>item.itemName ?? item.item), keys.items),
      augments: unique([...array(row.top_augments), ...array(validDetail?.augments)].map(augment => typeof augment === "string" ? augment : augment?.aug).filter(id => Object.hasOwn(keys.augments,id))).slice(0, 8),
      sample: {units:keys.units, performance:games(row.overall.count) ? {games:row.overall.count, average:value} : null},
      source:sourceInfo("MetaTFT", fetchedAt, season), ranks:"Amostra MetaTFT", fetchedAt,
    })];
  });
  const championStatistics = {};
  if (unitFeed?.tft_set === `TFTSet${season.set}`) for (const [id, unit] of Object.entries(unitFeed.units || {})) {
    if (!keys.units.has(id) || !games(unit.count) || !average(unit.avg)) continue;
    championStatistics[id] = {set:season.set, patch:season.patch, ranks:"Amostra MetaTFT", region, made:Math.floor(Date.parse(fetchedAt)/1000), source:"MetaTFT",sourceUrl:season.urls?.MetaTFT || SOURCE_URLS.MetaTFT,
      performance:{games:unit.count,average:unit.avg},itemBuilds:[],topItems:unique(array(unit.items).map(item=>item.itemName).filter(id=>keys.items.has(id))).slice(0,20)};
  }
  return {source:"MetaTFT", fetchedAt, comps, championStatistics};
}

export function mergePartnerChampionStatistics(blitz, meta, baseline = {}) {
  const statistics = { ...baseline, ...meta, ...blitz };
  for (const [id, ranking] of Object.entries(meta || {})) {
    if (!ranking.topItems?.length || !blitz?.[id]) continue;
    const { set, patch, made, source, sourceUrl, topItems } = ranking;
    statistics[id] = { ...statistics[id], itemRanking: { set, patch, made, source, sourceUrl, topItems } };
  }
  return statistics;
}

export function unifyCatalog(pivotStatus, sources) {
  const pivot = pivotStatus.snapshot;
  const providers = NETWORK_SOURCES.flatMap(name => sources[name]?.snapshot ? [sources[name].snapshot] : []);
  const championStatistics = mergePartnerChampionStatistics(
    sources.Blitz?.snapshot?.championStatistics,
    sources.MetaTFT?.snapshot?.championStatistics,
    pivot.championStatistics,
  );
  return {
    ...pivotStatus,
    providers: [...NETWORK_SOURCES.map(name => ({name, fetchedAt:sources[name]?.snapshot?.fetchedAt, count:sources[name]?.snapshot?.comps.length || 0, error:sources[name]?.error || null})), {name:"PivotTFT", fetchedAt:pivot.fetchedAt, count:pivot.comps.length,error:pivotStatus.error || null}],
    error: null,
    snapshot: {...pivot, edition:providers.length ? {...pivot.edition, patch:TFT_PATCH} : pivot.edition,
      fetchedAt:[pivot.fetchedAt,...providers.map(p=>p.fetchedAt)].sort().at(-1), comps:[...providers.flatMap(p=>p.comps),...pivot.comps], championStatistics,
      earlyBoards:providers.find(p=>p.source === "Blitz")?.earlyBoards || []},
  };
}
