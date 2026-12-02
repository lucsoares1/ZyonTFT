import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matchShop, recognizeNames, shopAmbiguousNames } from "../src/shop.mjs";
import { ACTIVE_SET_REVISION, activeCatalogStatus } from "../src/season-catalog.mjs";
import { ownShoppingWishes, partnerNeeds } from "../src/duo-plans.mjs";
import { migrateSaved } from "../src/preferences.mjs";
import { costOdds, planForLevel } from "../src/level-planner.mjs";
import { buildCompSections } from "../src/comp-tiers.mjs";

const bundled = JSON.parse(readFileSync(new URL("../src/generated/set19.json", import.meta.url)));
const { champions } = bundled.data;
const roster = Object.fromEntries(champions.map(unit => [unit.id, unit]));

test("the installed catalog starts on live Set 19 with ranked compositions and both providers", () => {
  const { snapshot, providers } = activeCatalogStatus(bundled);
  assert.equal(snapshot.edition.setNumber, 19);
  assert.match(snapshot.edition.patch, /^19\.\d+$/);
  assert.deepEqual(providers.map(provider => provider.name), ["Blitz", "MetaTFT"]);
  assert.ok(providers.every(provider => provider.count >= 10));
  assert.ok(snapshot.comps.every(comp => comp.source.set === 19 && comp.champions.every(id => roster[id])));
  assert.ok(buildCompSections(snapshot.comps, { set: 19, patch: snapshot.edition.patch }).some(section => section.id === "S"));
});

test("store readings match Set 19 plans and duo requests on their original cards", () => {
  const now = Date.now();
  const slots = recognizeNames(["K'Sante", "Bard", "Mestre Yi", "Smeech", "Nunu & Willump"], champions);
  assert.deepEqual(slots.map(slot => slot.id), ["DA_KSante19", "DA_Bard19", null, "DA_Smeech19", "DA_Nunu19"]);
  const session = { matchId: "match19", context: { copies: {} } };
  const comp = { champions: ["DA_KSante19"], carry: "DA_KSante19", style: "Personalizada" };
  const own = ownShoppingWishes(comp, undefined, session, roster, { buy: [{ id: "DA_Smeech19", goal: 1 }] });
  const duo = partnerNeeds({
    session: { id: "duo19" },
    partnerPlan: { updated_at: new Date(now).toISOString(), payload: { playing: true, shopping: [{ id: "DA_Bard19", goal: 1, owned: 0 }] } },
  }, session, now);
  assert.deepEqual(matchShop(slots, [...own, ...duo].map(unit => unit.id)).filter(slot => slot.highlighted).map(slot => slot.index), [0, 1, 3]);
});

test("OCR disambiguates Akali by traits and maps hero augment forms to the shop champion", () => {
  const slots = recognizeNames(["Akali", "Akali\nK/DA", "Akali\nTrue Damage\nFreestyle", "Akali\nK/DA\nTrue Damage", "Annie"], champions);
  assert.ok(shopAmbiguousNames(champions).includes("akali"));
  assert.deepEqual(slots.map(slot => slot.id), [null, "DA_AkaliKDA19", "DA_Akali_TrueDamage19", null, "DA_Annie19"]);
});

test("season migration keeps incompatible personal plans intact and drops obsolete public pins", () => {
  const comp = activeCatalogStatus(bundled).snapshot.comps[0];
  const legacy = { id: "comp-old", name: "Meu plano", style: "Personalizada", champions: ["DA_18_Annie"], carry: "DA_18_Annie" };
  const defaults = { comps: [comp], active: comp.id, pinned: comp.id, selected: comp.champions };
  const result = migrateSaved({
    dataRevision: "set18-old", comps: [legacy], active: legacy.id, pinned: "s18-old", selected: legacy.champions,
    graphicsMode: "performance", displayId: 4,
  }, defaults, champions, ACTIVE_SET_REVISION);
  assert.deepEqual(result.comps, [comp, legacy]);
  assert.equal(result.active, comp.id);
  assert.equal(result.pinned, null);
  assert.deepEqual(result.selected, []);
  assert.equal(result.graphicsMode, "performance");
  assert.equal(result.displayId, 4);
});


test("the shop reserves available pieces one level before a published Set 19 opener", () => {
  const comp = {
    id: "s19-test-opener", style: "Fast 8", champions: ["DA_Garen19"], carry: "DA_Garen19",
    source: { set: 19 },
    pivot: { levels: [
      { level: 3, units: [] },
      { level: 4, units: ["DA_Neeko19", "DA_Gragas19", "DA_Evelynn19"] },
      { level: 5, units: ["DA_Gragas19", "DA_Garen19"] },
    ] },
  };
  const wishes = (level, overrides) =>
    ownShoppingWishes({ ...comp, ...overrides }, undefined, { context: { level, copies: {} } }, roster, {})
      .map(unit => unit.id);
  assert.ok(planForLevel(comp, roster, { level: 3 }).reserve.includes("DA_Neeko19"));
  assert.ok(wishes(3).includes("DA_Neeko19"));
  assert.ok(wishes(3).includes("DA_Gragas19"));
  assert.ok(!wishes(3).includes("DA_Evelynn19"), "a three-cost unit cannot appear at level three");
  assert.ok(!wishes(2).includes("DA_Neeko19"));
  assert.ok(!wishes(3, { excludedChampions: ["DA_Neeko19"] }).includes("DA_Neeko19"));
  assert.ok(!wishes(3, { style: "Personalizada" }).includes("DA_Neeko19"));
  assert.ok(!wishes(5).includes("DA_Neeko19"), "an opener unit no longer on the route stops being marked");
});


test("Kai’Sa is reserved at level 4, bought at level 5 and dropped when she leaves the route", () => {
  const comp = bundled.sources.Blitz.comps.find(entry =>
    entry.pivot?.levels.find(level => level.level === 5)?.units.includes("DA_Kaisa19") &&
    entry.pivot?.levels.find(level => level.level === 4)?.units.includes("DA_Neeko19") &&
    !entry.pivot?.levels.find(level => level.level === 4)?.units.includes("DA_Kaisa19") &&
    entry.pivot?.levels.find(level => level.level === 7)?.units.length &&
    !entry.pivot?.levels.find(level => level.level === 7)?.units.includes("DA_Kaisa19") &&
    !entry.pivot?.levels.find(level => level.level === 8)?.units.includes("DA_Kaisa19") &&
    !entry.champions.includes("DA_Kaisa19"));
  assert.ok(comp);
  const id = "DA_Kaisa19";
  for (const name of ["Kai'Sa", "Kai’Sa", "Kai Sa"]) assert.equal(recognizeNames([name], champions)[0].id, id);
  assert.ok(planForLevel(comp, roster, { level: 4 }).reserve.includes(id));
  assert.ok(planForLevel(comp, roster, { level: 5 }).search.includes(id));
  assert.ok(!planForLevel(comp, roster, { level: 4, copies: { [id]: 3 } }).reserve.includes(id));
  assert.ok(!ownShoppingWishes(comp, undefined, { context: { level: 7 } }, roster, {}).some(unit => unit.id === id));
});

test("all published Set 19 boards flag available current and next level units", () => {
  for (const comp of activeCatalogStatus(bundled).snapshot.comps) {
    for (let level = 2; level <= 10; level++) {
      const plan = planForLevel(comp, roster, { level });
      const marked = new Set([...comp.champions, ...plan.search, ...plan.reserve]);
      const steps = (comp.pivot?.levels || []).filter(step => step.level === level || step.level === level + 1);
      for (const id of steps.flatMap(step => step.units)) {
        if (costOdds(level, roster[id]?.cost)) assert.ok(marked.has(id), `${comp.name}: ${id} no nível ${level}`);
      }
    }
  }
});
