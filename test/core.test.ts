import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compareRolls,demo,resolveDuel } from '../src/rules.ts';
import { openReports } from '../server/reports.ts';

test('ordered d20 checksum and one-step boundaries',()=>{
 let wins=0,ties=0,losses=0;
 for(let a=1;a<=20;a++)for(let d=1;d<=20;d++){const r=compareRolls(a,d);if(r.hit)wins++;else if(a===d)ties++;else losses++}
 assert.deepEqual([wins,ties,losses],[190,20,190]);
 assert.equal(compareRolls(14,13).hit,true);assert.equal(compareRolls(13,13).hit,false);assert.equal(compareRolls(12,13).hit,false);
});
test('a blocked spell still pays; modifiers can turn a raw tie into a hit',()=>{
 const d=demo(),blocked=resolveDuel(d);
 assert.deepEqual([blocked.outcome,blocked.attackerMana,blocked.defenderHp],['block',8,10]);
 assert.equal(resolveDuel({...d,attackBonus:1}).defenderHp,7);
});
test('knockout takes a gem from a wizard holding one, and fifth gem ends the match',()=>{
 const d={...demo(),attack:14,defenderHp:3,defenderGems:2};
 assert.equal(resolveDuel(d).outcome,'knockout');
 const last=resolveDuel({...d,attackerGems:4});
 assert.deepEqual([last.outcome,last.attackerGems,last.defenderGems],['winner',5,1]);
});
test('invalid rolls, a third spell and unaffordable costs are rejected',()=>{
 for(const mutation of [{attack:0},{spellNumber:3},{attackerMana:1}])assert.throws(()=>resolveDuel({...demo(),...mutation}));
});
test('unresolved timing does not get a false official answer',()=>assert.equal(resolveDuel({...demo(),attackerMana:2}).outcome,'unresolved'));
test('reports persist, replay exactly, and only explicitly approved cases export',()=>{
 const dir=mkdtempSync(join(tmpdir(),'wizards-test-'));
 try{
  const path=join(dir,'reports.sqlite');let db=openReports(path);
  const first=db.record(demo('persist'));db.close();
  db=openReports(path); const saved=db.get('persist')!;
  assert.deepEqual(saved,first);assert.deepEqual(resolveDuel(saved.input),saved.result);
  assert.deepEqual(db.list(true),[]); db.approve('persist');
  assert.deepEqual(db.list(true).map(r=>r.id),['persist']);
  assert.throws(()=>db.record({...demo('persist'),attack:20}));
  db.record({...demo('unresolved'),attackerMana:2});assert.throws(()=>db.approve('unresolved'));
  db.close();
 }finally{rmSync(dir,{recursive:true,force:true})}
});
