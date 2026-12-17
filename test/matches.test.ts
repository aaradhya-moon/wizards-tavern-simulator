import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runMatch} from '../src/match.ts';
import {openMatches,runBatch,replayMatch} from '../server/matches.ts';
import {openReports} from '../server/reports.ts';

test('seed replays exact automated actions and produces a winner',()=>{
  const opts={seed:42,players:4,maxTurns:450};
  const a=runMatch(opts,true),b=runMatch(opts,true);
  assert.deepEqual(a,b);
  assert.equal(a.outcome,'completed');
  assert.equal(a.final.wizards[a.winner!]!.gems,5);
  assert.ok(a.trace!.some(t=>t.move==='round-event'));
  assert.ok(a.trace!.some(t=>t.move==='fixture-counter'));
  assert.ok(a.trace!.some(t=>t.move==='fixture-combo'));
  assert.equal(a.chatbotEligible,false);
});
test('passive bots trigger reproducible stall finding without a winner',()=>{
  const a=runMatch({seed:8,players:2,maxTurns:100,stallTurns:10,policies:['passive','passive']},true);
  assert.equal(a.outcome,'stall');assert.equal(a.turns,10);assert.equal(a.winner,null);
  assert.equal(a.findings[0]?.code,'no-damage-window');
});
test('short turn cap and bad configuration are reported',()=>{
  assert.equal(runMatch({seed:42,players:8,maxTurns:1}).outcome,'turn-limit');
  assert.throws(()=>runMatch({seed:-1,players:8,maxTurns:10}));
  assert.throws(()=>runMatch({seed:1,players:1,maxTurns:10}));
});
test('match batches persist, replay after reopening, and stay out of reviewed export',()=>{
  const dir=mkdtempSync(join(tmpdir(),'wizards-bot-test-'));
  try {
    const path=join(dir,'reports.sqlite');let db=openMatches(path);
    const summary=runBatch(db,30,31,{players:4,maxTurns:450});
    assert.ok(summary.completed>0);assert.equal(summary.completed+summary.turnLimit+summary.stall,30);assert.equal(summary.invalid,0);db.close();
    db=openMatches(path);
    assert.ok(replayMatch(db,summary.longest.id).replayedExactly);db.close();
    const reviewed=openReports(path);assert.deepEqual(reviewed.list(true),[]);reviewed.close();
  } finally {rmSync(dir,{recursive:true,force:true})}
});
