import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,ICON_LEGEND,SPECS} from '../src/retail-cards.ts';
import {SIGILS,sigilsAt} from '../src/card-sigils.ts';
import {sigilCandidates,sigilIndex,summarizeSigilCoverage} from '../src/sigil-coverage.ts';

test('all 76 printed card designs have a visual sigil record including empty ones',()=>{
 assert.equal(Object.keys(SIGILS).length,76);
 assert.deepEqual(CATALOG.map(c=>c.page).sort((a,b)=>a-b),Object.keys(SIGILS).map(Number).sort((a,b)=>a-b));
 for(const c of CATALOG)for(const ic of c.sigils)assert.ok(ic in ICON_LEGEND);
 for(const [page,s] of Object.entries(SPECS))assert.deepEqual(sigilsAt(Number(page)),s.icons);
 assert.deepEqual(sigilIndex().noPrintedSigils,['Mana Potion','Transmute']);
 assert.equal(sigilIndex().physicalCards,170);
});
test('compound marks are one sigil and printed marks do not imply complete card behavior',()=>{
 assert.deepEqual(sigilsAt(107),['defenseRoll','counter','defense']);
 assert.deepEqual(sigilsAt(39),['specialD20','multiplePlayers','attack']);
 assert.deepEqual(sigilsAt(275),['duration','stackable','reroll','defenseRoll']);
 assert.deepEqual(sigilsAt(327),['duration','multiplePlayers']);
 assert.deepEqual(sigilsAt(337),['multiplePlayers','attackRoll']);
});
test('sigils queue counters both ways, stackable duplicate copies, and special d20 cases',()=>{
 const p=sigilCandidates();
 assert.ok(p.find(c=>c.key==='1>107')?.cues.includes('response-window'));
 assert.ok(p.find(c=>c.key==='107>1')?.cues.includes('response-window'));
 assert.ok(p.find(c=>c.key==='129>129')?.cues.includes('duration-and-stack'));
 assert.equal(p.some(c=>c.key==='265>265'),false);
 assert.ok(p.find(c=>c.key==='39>219')?.cues.includes('special-d20'));
});
test('report compares observed adjacent orders in just that direction without calling them tested combos',()=>{
 const summary=summarizeSigilCoverage({'1>107':3,'247>331':500});
 assert.equal(summary.observedAdjacentOrders,1);
 assert.equal(summary.notObservedAdjacentOrders,summary.candidateOrders-1);
 assert.match(summary.note,/not evidence/);
});
