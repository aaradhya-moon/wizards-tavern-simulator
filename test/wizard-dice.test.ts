import test from 'node:test';
import assert from 'node:assert/strict';
import {RetailMatch,ELEMENTS} from '../src/retail-match.ts';
import type {Player} from '../src/retail-match.ts';
import {CATALOG} from '../src/retail-cards.ts';
const mode={seed:777,seats:4,maxTurns:450,mode:'preview'} as const;
function add(m:RetailMatch,p:Player,page:number){
 for(const q of m.players){const i=q.hand.findIndex(c=>c.page===page);if(i>=0){const [c]=q.hand.splice(i,1);p.hand.push(c!);return c!;}}
 const i=m.drawPile.findIndex(c=>c.page===page);if(i<0)throw Error('Test card not available');
 const [c]=m.drawPile.splice(i,1);p.hand.push(c!);return c!;
}
function wipe(m:RetailMatch){for(const p of m.players){m.discard.push(...p.hand.splice(0));p.mana=10;p.hp=10;}}
test('inventory counts separate elemental spell, item, and event copies',()=>{
 const count=(kind:string)=>CATALOG.filter(c=>c.kind===kind).reduce((n,c)=>n+c.copies,0);
 assert.deepEqual(['spell','item','event'].map(count),[120,24,26]);
});
test('each of the eight dice grants only its matching spell bonus',()=>{
 const m=new RetailMatch(mode);
 const p=m.players[0]!;
 const pages=[1,31,61,91,129,167,205,211];
 for(const [i,el] of ELEMENTS.entries()){
   p.element=el;
   for(const [j,page] of pages.entries())assert.equal(m.printed(p,page),i===j,el+' × '+page);
 }
});
test('Power Exchange moves the die specialization to the next seat, without moving resources',()=>{
 const m=new RetailMatch(mode,true), a=m.players[0]!;
 m.players[0]!.element='Fire';m.players[1]!.element='Earth';m.players[2]!.element='Nature';m.players[3]!.element='Ice';
 const before=m.players.map(x=>x.element);
 const stats=m.players.map(p=>[p.hp,p.mana,p.gems,p.hand.map(c=>c.id)]);
 const i=m.eventPile.findIndex(c=>c.page===325);
 const [event]=m.eventPile.splice(i,1);assert.ok(event);
 m.event(event,a);
 assert.deepEqual(m.players.map(x=>x.element),['Ice','Fire','Earth','Nature']);
 assert.deepEqual(m.players.map(p=>[p.hp,p.mana,p.gems,p.hand.map(c=>c.id)]),stats);
 assert.notDeepEqual(m.players.map(p=>p.element),before);
 assert.equal(m.printed(m.players[1]!,1),true);
 assert.equal(m.printed(a,1),false);m.check();
});
test('after an exchange, a defeated player uses the new die’s power',()=>{
 const m=new RetailMatch(mode,true),a=m.players[0]!,b=m.players[1]!;
 a.element='Earth';b.element='Fire';m.players[2]!.element='Wind';m.players[3]!.element='Ice';
 const [event]=m.eventPile.splice(m.eventPile.findIndex(c=>c.page===325),1);m.event(event!,a);
 m.damage(b,10,a,'spell');assert.equal(b.revive,true);m.revive(b);
 assert.ok(m.trace.some(t=>t.kind==='revival:Earth'&&t.data.seat===b.seat));
 assert.ok(!m.trace.some(t=>t.kind==='revival:Fire'&&t.data.seat===b.seat));m.check();
});
test('Light revival rolls eight dice and takes two gems at exactly 100, not 99',()=>{
 for(const targetTotal of [99,100]){
  const m=new RetailMatch(mode,true),p=m.players[0]!,a=m.players[1]!,b=m.players[2]!;
  p.element='Light'; p.revive=true;p.hp=0;m.discard.push(...p.hand.splice(0));a.gems=2;b.gems=2;
  m.forcedRolls.push(13,13,13,13,12,12,12,targetTotal-88);
  m.revive(p);
  assert.equal(m.coverage['roll:light-revival'],8);
  assert.equal(p.gems,targetTotal===100?2:0);assert.equal(a.gems,targetTotal===100?1:2);assert.equal(b.gems,targetTotal===100?1:2);
  m.check();
 }
});
test('Lightning on revival drains pre-defeat Mana capped at four',()=>{
 const m=new RetailMatch(mode),p=m.players[0]!;
 p.element='Lightning';p.hp=0;p.mana=7;p.revive=true;m.discard.push(...p.hand.splice(0));
 m.revive(p);assert.equal(m.players.slice(1).every(q=>q.mana===6),true);m.check();
});
test('Prismatic grants matching spells without changing the owner’s revival die',()=>{
 const m=new RetailMatch(mode,true);wipe(m);
 const p=m.players[0]!,q=m.players[1]!;p.element='Wind';q.element='Ice';
 m.item(p,add(m,p,283));
 assert.equal(m.printed(p,1),true);assert.equal(m.printed(p,167),true);assert.equal(p.element,'Wind');
 m.damage(p,10,q,'spell');m.revive(p);
 assert.ok(m.trace.some(t=>t.kind==='revival:Wind'&&t.data.seat===p.seat));
 assert.equal(m.printed(p,1),false);m.check();
});
