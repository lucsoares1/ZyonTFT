import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {boardPositions,championRole} from '../src/planning.mjs';
import {boardConstructionLevel,boardPositionCaption,nextBoardReturn,plannedBoard,publishedBoard,publishedLevelRoute} from '../src/board-preview.mjs';
import {planForLevel,shopRules} from '../src/level-planner.mjs';
const catalog=Object.fromEntries(JSON.parse(fs.readFileSync('src/generated/catalog.json')).champions.map(c=>[c.id,c]));
const {comps}=JSON.parse(fs.readFileSync('src/generated/pivot.json'));
const kayle=comps.find(c=>c.name==='Lunar Kayle');

test('board captions attribute the cells for the current view', () => {
  for (const source of ['Blitz','MetaTFT','PivotTFT']) {
    const comp = {style:'Fast 8',source:{name:source},champions:['a','b'],positions:{a:0,b:24}};
    assert.equal(boardPositionCaption(comp), `Posicionamento do guia ${source}.`);
    assert.equal(boardPositionCaption(comp,{positions:{a:0}}), `Posicionamento de ${source}, complementado pelo Zyon.`);
    assert.equal(boardPositionCaption(comp,{positions:{}}), 'Posicionamento sugerido pelo Zyon.');
    assert.equal(boardPositionCaption({...comp,style:'Personalizada'}), 'Posições do seu plano.');
  }
});
const sorted=value=>Object.fromEntries(Object.entries(value).sort());

test('published level six keeps the same saved cells and equipment as adaptive progression',()=>{
  const context={level:6,copies:{}},plan=planForLevel(kayle,catalog,context);
  const step=kayle.pivot.levels.find(s=>s.level===6);
  const route=publishedBoard(kayle,catalog,{level:6,units:step.units,context});
  const progression=plannedBoard(kayle,catalog,plan,context.copies);
  assert.deepEqual(sorted(route.positions),sorted(progression.positions));
  assert.deepEqual(sorted(route.items),sorted(progression.items));
  for(const id of step.units)assert.equal(route.positions[id],kayle.positions[id],id+' retains its published cell');
  assert.equal(route.positions[kayle.carry],24);
});

test('every matching published and adaptive team has identical cells, items and stars',()=>{
  let checked=0;
  for(const comp of comps)for(const step of comp.pivot.levels){
    const context={level:step.level,copies:{}},plan=planForLevel(comp,catalog,context);
    if([...step.units].sort().join()!==[...plan.team.ids].sort().join())continue;
    const route=publishedBoard(comp,catalog,{level:step.level,units:step.units,context});
    const adaptive=plannedBoard(comp,catalog,plan,context.copies);
    for(const field of ['positions','items','stars'])assert.deepEqual(sorted(route[field]),sorted(adaptive[field]),comp.name+' '+step.level+' '+field);
    checked++;
  }
  assert.ok(checked>300);
});

test('fallback cells are independent of roster order and use the same role authority as labels',()=>{
  const comp={champions:['DA_Nidalee18_AP','DA_18_Kayle','DA_18_Leona']};
  const positions=boardPositions(comp,catalog);
  assert.deepEqual(positions,boardPositions({...comp,champions:[...comp.champions].reverse()},catalog));
  assert.equal(championRole('DA_Nidalee18_AP',catalog.DA_Nidalee18_AP.role),'Retaguarda');
  assert.ok(positions.DA_Nidalee18_AP>=14);
  for(const [id,rule]of Object.entries(shopRules.units))assert.equal(championRole(id,catalog[id]?.role),rule.frontline?'Linha de frente':'Retaguarda');
  assert.equal(championRole('custom','Linha de frente'),'Linha de frente');
});

test('an owned published alternative agrees with the adaptive board without changing the plan',()=>{
  const before=JSON.stringify(kayle),step=kayle.pivot.levels.find(s=>s.level===6),swaps=step.variants[0];
  const units=step.units.map(id=>swaps.find(s=>s.replaces===id)?.championId||id);
  const context={level:6,copies:{[swaps[0].championId]:3}};
  const adaptive=plannedBoard(kayle,catalog,planForLevel(kayle,catalog,context),context.copies);
  const route=publishedBoard(kayle,catalog,{level:6,units,swaps,context});
  assert.deepEqual([...route.champions].sort(),[...adaptive.champions].sort());
  assert.deepEqual(sorted(route.positions),sorted(adaptive.positions));
  assert.deepEqual(sorted(route.items),sorted(adaptive.items));
  assert.deepEqual(sorted(route.stars),sorted(adaptive.stars));
  assert.equal(JSON.stringify(kayle),before);
});

test('manual saved positions survive every preview and retain valid unique cells',()=>{
  const manual={...kayle,style:'Personalizada',positions:{...kayle.positions,[kayle.carry]:26}};
  const before=JSON.stringify(manual),plan=planForLevel(manual,catalog,{level:8});
  const board=plannedBoard(manual,catalog,plan);
  assert.equal(board.positions[kayle.carry],26);
  assert.equal(new Set(Object.values(board.positions)).size,board.champions.length);
  assert.equal(JSON.stringify(manual),before);
});


test("bench returns require a later playable board", () => {
  const comp = { champions: ["later", "final-only"], pivot: { levels: [
    { level: 5, units: ["later", "sold", "final-only"] },
    { level: 6, units: ["replacement"] },
    { level: 8, units: ["later"] },
    { level: 7, units: ["replacement"], boards: [{ units: ["later"] }] },
  ] } };
  const route = publishedLevelRoute(comp);
  assert.equal(nextBoardReturn("later", 6, route), 7);
  assert.equal(nextBoardReturn("final-only", 6, route), undefined);
  assert.equal(nextBoardReturn("sold", 6, route), undefined);
  assert.equal(nextBoardReturn("later", Infinity, route), undefined);
});

test("a temporary holder passes the loadout forward and does not get it back after the owner leaves", () => {
  const [owner, holder, tank] = ["owner", "holder", "tank"];
  const units = {
    [owner]: {id:owner, name:"Owner", cost:4, role:"Retaguarda", traits:[], position:24},
    [holder]: {id:holder, name:"Holder", cost:2, role:"Retaguarda", traits:[], position:24},
    [tank]: {id:tank, name:"Tank", cost:2, role:"Linha de frente", traits:[], position:3},
  };
  const items = ["blade", "bow", "cape"];
  const comp = {
    id:"equipment-transition", name:"Equipment transition", carry:owner, style:"Fast 9",
    champions:[tank,owner], items:{[owner]:items,[tank]:["shield"]},
    pivot:{levels:[
      {level:6, units:[tank,holder], variants:[]},
      {level:8, units:[tank,owner], variants:[]},
      {level:9, units:[tank,holder], variants:[]},
    ]},
  };
  const route = publishedLevelRoute(comp);
  const board = level => publishedBoard(comp, units, route.find(step => step.level === level));
  assert.deepEqual(board(6).items, {[tank]:["shield"], [holder]:items});
  assert.ok(board(6).boardItemTransfers.some(t => t.target === owner && t.holder === holder && t.temporary));
  assert.deepEqual(board(8).items, {[tank]:["shield"], [owner]:items});
  assert.deepEqual(board(9).items, {[tank]:["shield"]});
  assert.ok(board(9).boardItemTransfers.some(t => t.target === owner && t.held));
  assert.equal(boardConstructionLevel(comp, route), 8);
  assert.equal(nextBoardReturn(owner, 9, route), undefined);
});
