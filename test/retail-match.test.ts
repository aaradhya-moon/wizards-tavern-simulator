import test from 'node:test';
import assert from 'node:assert/strict';
import {RetailMatch,runRetailMatch,ELEMENTS} from '../src/retail-match.ts';
import type {Player} from '../src/retail-match.ts';
import {openRetailMatches,retailBatch,replayRetail} from '../server/retail-matches.ts';
import {openReports} from '../server/reports.ts';
const opts={seed:100,seats:4,maxTurns:450,mode:'preview'} as const;
function add(m:RetailMatch,p:Player,page:number){
 const i=m.drawPile.findIndex(c=>c.page===page);if(i<0)throw Error('Test card not present');
 const c=m.drawPile.splice(i,1)[0]!;p.hand.push(c);return c;
}
test('real full deck is distributed into two valid piles without wizard references',()=>{
 const m=new RetailMatch(opts,true);
 assert.equal(m.all.length,170);assert.equal(m.eventPile.length,26);assert.equal(m.drawPile.length,128);
 assert.equal(m.players.every(p=>p.hand.length===4&&p.hp===10&&p.mana===10),true);
 m.check();
});
test('strict mode stops at an explicit real ruling and never marks it eligible',()=>{
 const x=runRetailMatch({...opts,mode:'strict'},true);
 assert.equal(x.status,'unresolved');assert.match(x.detail??'',/group-attack-roll-order/);
 assert.equal(x.winner,null);assert.equal(x.chatbotEligible,false);assert.deepEqual(x.assumptions,{});
});
test('real preview matches replay deterministically and maintain the physical deck',()=>{
 const a=runRetailMatch(opts,true),b=runRetailMatch(opts,true);
 assert.deepEqual(a,b);assert.equal(a.status,'win');assert.ok(a.final[a.winner!]!.gems>=5);
 assert.ok(a.trace!.some(x=>x.kind.startsWith('revival:')));
 assert.ok(a.trace!.some(x=>x.kind.startsWith('ruling:')));
 assert.equal(a.chatbotEligible,false);
});
test('real preview batch covers every card without state failures in the checked seed range',()=>{
 const db=openRetailMatches(':memory:');
 try{
   const r=retailBatch(db,300,opts);
   assert.equal(r.cardsSeen,76);assert.equal(r.results['invariant-failure'],0);
   assert.equal(r.results.win+r.results['turn-limit']+r.results.stalled,300);
   assert.ok(r.results.win>0);assert.ok(r.orderedPairsObserved>1000);
   const slow=Object.values(r.review)[0];if(slow)assert.equal(replayRetail(db,slow.id).replayedExactly,true);
 } finally{db.close();}
});
test('preview awards the fifth gem and preserves spell/item card inventory',()=>{
 const m=new RetailMatch(opts,true),a=m.players[0]!,b=m.players[1]!;
 a.gems=4;b.gems=2;b.hp=1;
 m.damage(b,1,a,'spell');
 assert.equal(m.winner,a.seat);assert.equal(a.gems,5);assert.equal(b.gems,1);assert.equal(b.revive,true);
 m.check();
});
test('all eight wizard revival handlers return legal state and cite the source',()=>{
 for(const e of ELEMENTS){
   const m=new RetailMatch(opts,true),p=m.players[0]!,rival=m.players[1]!;
   p.element=e;p.revive=true;p.hp=0;p.mana=4;
   m.discard.push(...p.hand.splice(0));m.revive(p);m.check();
   assert.equal(p.hp,10);assert.equal(p.revive,false);assert.ok(p.hand.length>=4);
   assert.ok(m.trace.some(x=>x.kind==='revival:'+e));
   if(e==='Earth')assert.equal(rival.mana,9);
   if(e==='Lightning')assert.equal(rival.mana,6);
 }
});
test('Thunderstorm uses one special d20 per rival, not opposing rolls',()=>{
 const m=new RetailMatch(opts,true),p=m.players[0]!;
 p.element='Lightning';const opposing=m.others(p);
 const original=opposing.map(q=>q.hp);m.forcedRolls.push(10,11,8);
 m.spell(p,add(m,p,39));m.check();
 assert.deepEqual(opposing.map(q=>q.hp),[original[0]!-3,original[1],original[2]!-3]);
 assert.equal(m.coverage['roll:thunderstorm'],3);
 assert.equal(m.coverage['roll:defense'],undefined);
});
test('real turn handles a persisted attack item before an opposed attack',()=>{
 const m=new RetailMatch(opts,true),p=m.players[0]!,q=m.players[1]!;
 p.element='Fire';q.hp=10;
 // Strip reactive cards from target and preserve the physical deck.
 m.discard.push(...q.hand.splice(0));
 m.item(p,add(m,p,271));
 m.discard.push(...q.hand.splice(0));
 m.forcedRolls.push(10,11);
 m.spell(p,add(m,p,1),q);
 assert.equal(q.hp,8);
 assert.equal(m.ordered['271>1'],1);
 m.check();
});
test('acid defense lasts to caster’s next turn, not the target’s',()=>{
 const m=new RetailMatch(opts,true),a=m.players[0]!,b=m.players[1]!;
 b.acid=3;b.acidBy=a.seat;
 m.startTurn(b);assert.equal(b.acid,3);
 m.startTurn(a);assert.equal(b.acid,0);assert.equal(b.acidBy,null);
});
test('playing Provoke on a frozen wizard does not choose them as an illegal attack target',()=>{
 const m=new RetailMatch(opts,true),a=m.players[0]!,b=m.players[1]!;
 b.spellShield=true;m.discard.push(...b.hand.splice(0));add(m,b,17);
 m.spell(a,add(m,a,197),b);m.check();
 assert.ok(m.trace.some(x=>x.kind==='card:17'));
 assert.equal(b.hp,10);
});
test('retail reports do not enter reviewed chatbot exports',()=>{
 const a=openReports(':memory:'), b=openRetailMatches(':memory:');
 try{const s=retailBatch(b,1,{...opts,mode:'strict'});assert.equal(s.chatbotEligible,false);assert.deepEqual(a.list(true),[]);}
 finally{a.close();b.close();}
});
