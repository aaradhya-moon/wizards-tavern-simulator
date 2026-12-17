import {test} from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, SPECS, coverage, requireFullRetailImplementation } from '../src/retail-cards.ts';
import { runRetailScenario } from '../src/retail-scenario.ts';
import type { Scenario } from '../src/retail-scenario.ts';
const turn=(player:string)=>({type:'turn',player} as const);
const play=(player:string,card:number,extras: {target?:string;attack?:number;defense?:number;counter?:number}={})=>({type:'play',player,card,...extras} as const);
const atk=(card:number,attack=11,defense=10,counter?:number)=>play('A',card,{target:'B',attack,defense,counter});
const fixture=(a:number[],b:number[],actions:Scenario['actions'],element:Scenario['players'][0]['element']='Fire'):Scenario=>({players:[{id:'A',element,hand:a},{id:'B',element:'Ice',hand:b}],actions});

test('print counts, pages and unsupported cards stay explicit',()=>{
 const c=coverage();
 assert.equal(c.distinctCards,76);assert.equal(c.physicalCards,170);assert.equal(c.implementedCards,21);
 assert.equal(c.pending.length,55);assert.equal(CATALOG.filter(x=>x.kind==='event').length,26);
 assert.equal(CATALOG.every(x=>x.page%2===1&&x.page<=339),true);assert.equal(new Set(CATALOG.map(x=>x.page)).size,76);
 assert.deepEqual(SPECS[107]?.icons,['defenseRoll','counter','defense']);
 assert.throws(requireFullRetailImplementation,/55 card effects pending/);
});
test('Fireball costs one, Fire wizard deals two, off-element deals one',()=>{
 const a=runRetailScenario(fixture([1],[],[turn('A'),atk(1)]));
 const b=runRetailScenario(fixture([1],[],[turn('A'),atk(1)],'Earth'));
 assert.deepEqual([a.players[0]!.mana,a.players[1]!.hp,b.players[1]!.hp],[9,8,9]);
});
test('Wand before Fireball changes the roll; the reverse order does not',()=>{
 let x=runRetailScenario(fixture([271,1],[],[turn('A'),play('A',271),atk(1,10,11)]));
 let y=runRetailScenario(fixture([271,1],[],[turn('A'),atk(1,10,11),play('A',271)]));
 assert.deepEqual([x.players[1]!.hp,y.players[1]!.hp],[8,10]);
});
test('Wand + Fireball: all 400 ordered dice pairs use the +2 modifier and defender ties',()=>{
 let hits=0;
 for(let i=1;i<=20;i++)for(let j=1;j<=20;j++){
  const r=runRetailScenario(fixture([271,1],[],[turn('A'),play('A',271),atk(1,i,j)]));
  const hit=r.players[1]!.hp===8;assert.equal(hit,i+2>j);hits+=Number(hit);
 }
 assert.equal(hits,229);
});
test('Staff before Flame Strike adds damage to a hit, never to the roll',()=>{
 const setup=[turn('A'),play('A',265)];
 let hit=runRetailScenario(fixture([265,17],[],[...setup,atk(17,11,10)]));
 let tie=runRetailScenario(fixture([265,17],[],[...setup,atk(17,10,10)]));
 assert.deepEqual([hit.players[1]!.hp,tie.players[1]!.hp],[5,10]);
});
test('Amplify goes before, not after, the attack and never changes the roll',()=>{
 const s=runRetailScenario(fixture([47,31],[],[turn('A'),play('A',47),atk(31)],'Lightning'));
 const t=runRetailScenario(fixture([47,31],[],[turn('A'),atk(31),play('A',47)],'Lightning'));
 const miss=runRetailScenario(fixture([47,31],[],[turn('A'),play('A',47),atk(31,10,10)],'Lightning'));
 assert.deepEqual([s.players[1]!.hp,t.players[1]!.hp,miss.players[1]!.hp,miss.players[0]!.amplify],[6,8,10,0]);
});
test('Swirl reflects on a successful defense, including a tie, but not after a failed defense',()=>{
 const reflects=runRetailScenario(fixture([17],[107],[turn('A'),atk(17,11,11,107)]));
 const fails=runRetailScenario(fixture([17],[107],[turn('A'),atk(17,11,10,107)]));
 assert.deepEqual([reflects.players[0]!.hp,reflects.players[1]!.hp,reflects.players[1]!.mana],[7,10,8]);
 assert.deepEqual([fails.players[0]!.hp,fails.players[1]!.hp],[10,7]);
});
test('printed automatic blocks skip the defense roll and use their own costs',()=>{
 for(const card of [219,259]) {
  const s=runRetailScenario(fixture([17],[card],[turn('A'),play('A',17,{target:'B',counter:card})]));
  assert.deepEqual([s.players[1]!.hp,s.players[1]!.mana],[10,card===219?8:10]);
  assert.ok(!s.players[1]!.hand.includes(card));
 }
});
test('real card timing rejects late/off-window plays and third spells',()=>{
 assert.throws(()=>runRetailScenario(fixture([1],[107],[turn('B'),play('B',107)])),/trigger window/);
 assert.throws(()=>runRetailScenario(fixture([1,1,1],[],[turn('A'),atk(1),atk(1),atk(1)])),/Two spells/);
 assert.throws(()=>runRetailScenario(fixture([17,17],[259],[turn('A'),atk(17,11,10,259),atk(17,11,10,259)])),/Counter not in defender hand/);
});
test('Ice Armour stacking is capped at two and expires at the owner’s next turn',()=>{
 const setup=[turn('B'),play('B',129),play('B',129),turn('A')];
 const withArmour=runRetailScenario(fixture([55],[129,129],[...setup,atk(55)]));
 const expired=runRetailScenario(fixture([55],[129,129],[...setup,turn('B'),turn('A'),atk(55)]));
 assert.deepEqual([withArmour.players[1]!.hp,expired.players[1]!.hp],[10,7]);
 assert.throws(()=>runRetailScenario(fixture([55],[129,129,129],[turn('B'),play('B',129),play('B',129),play('B',129)])),/Two spells/);
});
test('Rage uses the Fire price and clears only after taking damage',()=>{
 const scenario=fixture([25,1],[31],[turn('A'),play('A',25),atk(1,7,11),turn('B'),play('B',31,{target:'A',attack:15,defense:10})]);
 const r=runRetailScenario(scenario);
 assert.deepEqual([r.players[0]!.mana,r.players[0]!.hp,r.players[0]!.rage,r.players[1]!.hp],[7,9,0,8]);
});
test('restoration caps at 10 and remains separate from attack counters',()=>{
 const s=fixture([17],[259],[turn('A'),atk(17),{type:'event',card:339}]);
 const r=runRetailScenario(s);
 assert.deepEqual([r.players[0]!.hp,r.players[1]!.hp,r.players[1]!.hand],[10,9,[259]]);
});
test('unresolved stacks, reflection boosts and unimplemented cards never get invented results',()=>{
 const stack=runRetailScenario(fixture([265,47,1],[],[turn('A'),play('A',265),play('A',47),atk(1)]));
 const reflect=runRetailScenario(fixture([47,1],[107],[turn('A'),play('A',47),atk(1,10,11,107)]));
 const unknown=runRetailScenario(fixture([77],[],[turn('A'),play('A',77)]));
 assert.equal(stack.status,'unresolved');assert.equal(reflect.status,'unresolved');assert.equal(unknown.status,'unresolved');
 assert.equal(reflect.players[0]!.mana,8);assert.equal(reflect.players[1]!.mana,10);
 assert.equal(unknown.chatbotEligible,false);
});
