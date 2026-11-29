import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createCatalogService } from "../electron/catalog-service.cjs";
import { validateComps } from "../src/comp-catalog.mjs";
import { compTier } from "../src/comp-tiers.mjs";
import { boardPositions } from "../src/planning.mjs";
import { mergePivot } from "../src/pivot-catalog.mjs";
import { unifyCatalog } from "../src/partner-catalog.mjs";
import { indexItemRecommendations, recommendItems } from "../src/item-recommendations.mjs";
import bundle from "../src/generated/partner-catalog.json" with {type:"json"};
import catalog from "../src/generated/catalog.json" with {type:"json"};
import registry from "../src/generated/pivot-registry.json" with {type:"json"};

test("bundled providers have valid IDs, boards and items for the installed set", () => {
  const roster = Object.fromEntries(catalog.champions.map(unit => [unit.id, unit]));
  for (const source of ["Blitz","MetaTFT"]) {
    const {comps} = bundle[source];
    validateComps(comps,catalog.champions,registry.items,{patch:"18.7"});
    assert.ok(comps.some(comp=>comp.pivot.levels.some(step=>step.boards.length>1)));
    assert.ok(comps.every(comp=>compTier(comp)!=="unranked"));
    for (const comp of comps) {
      const positions=boardPositions(comp,roster);
      for (const [id,cell] of Object.entries(comp.positions)) assert.equal(positions[id],cell);
    }
  }
});
test("Blitz gold and MetaTFT reroll counts remain distinct in the bundled catalog", () => {
  for (const comp of bundle.Blitz.comps) {
    const {levels, rounds} = comp.pivot.goldSpend;
    assert.ok(levels.some(point => point.rolling > 0));
    assert.ok(rounds.some(point => point.xp > 0 && point.rolling > 0));
    assert.deepEqual(rounds.map(point=>point.round), [...new Set(rounds.map(point=>point.round))].sort());
  }
  for (const comp of bundle.MetaTFT.comps) {
    const {levels, rounds, averageRolls} = comp.pivot.goldSpend;
    assert.equal(levels.length + rounds.length, 0);
    assert.ok(averageRolls.length && averageRolls.every(point=>point.rolling >= 0));
  }
});
test("offline first launch retains provider order and a failed refresh keeps each catalogue", async () => {
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),"zyon-offline-test-"));
  try {
    const service=createCatalogService(folder,{fetcher:async()=>{throw Error("offline");}});
    const initial=await service.get();
    const received=await service.refresh(true);
    assert.deepEqual(received.providers.map(p=>p.name),["Blitz","MetaTFT","PivotTFT"]);
    assert.ok(received.providers.every(p=>p.count>0&&p.error));
    assert.deepEqual(received.snapshot.comps,initial.snapshot.comps);
    assert.equal(received.snapshot.championStatistics.DA_18_Ahri.source,"Blitz");
    assert.equal(received.snapshot.championStatistics.DA_18_Ahri.itemRanking.source,"MetaTFT");
    const personal={id:"comp-test",style:"Personalizada"};
    assert.ok(mergePivot([personal],received.snapshot.comps).includes(personal));
  } finally { await fs.rmdir(folder); }
});

test("MetaTFT ranks champion items while Blitz remains first for comps and fills missing item rankings", () => {
  const id = "DA_18_Morgana";
  const pivot = {snapshot:{comps:[],edition:{patch:"18.6"}}};
  const sources = {Blitz:{snapshot:bundle.Blitz},MetaTFT:{snapshot:bundle.MetaTFT}};
  const {snapshot} = unifyCatalog(pivot,sources);
  assert.equal(snapshot.comps[0].source.name,"Blitz");
  assert.deepEqual(snapshot.championStatistics[id].performance,bundle.Blitz.championStatistics[id].performance);
  const recommendations = data => recommendItems(indexItemRecommendations(data.comps,registry.items,{
    set:18, patch:data.edition.patch, championStatistics:data.championStatistics,
  }),id);
  const morgana = recommendations(snapshot);
  assert.equal(morgana.itemRanking.source,"MetaTFT");
  assert.deepEqual(morgana.alternatives.slice(0,3).map(item=>item.id),bundle.MetaTFT.championStatistics[id].topItems.slice(3,6));
  const metaWithoutItems = {...bundle.MetaTFT,championStatistics:{
    ...bundle.MetaTFT.championStatistics, [id]:{...bundle.MetaTFT.championStatistics[id],topItems:[]},
  }};
  assert.equal(recommendations(unifyCatalog(pivot,{...sources,MetaTFT:{snapshot:metaWithoutItems}}).snapshot).itemRanking.source,"Blitz");
});
