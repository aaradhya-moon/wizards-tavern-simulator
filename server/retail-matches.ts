import { DatabaseSync } from 'node:sqlite';
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { ENGINE,runRetailMatch } from '../src/retail-match.ts';
import type { Options } from '../src/retail-match.ts';
import { summarizeSigilCoverage } from '../src/sigil-coverage.ts';
import { CATALOG,PRINT_EDITION } from '../src/retail-cards.ts';

type Result=ReturnType<typeof runRetailMatch>;
type Summary=Omit<Result,'trace'>;
export function openRetailMatches(path:string) {
  if(path!==':memory:')mkdirSync(dirname(path),{recursive:true,mode:0o700});
  const db=new DatabaseSync(path);
  db.exec("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS retail_batches(id TEXT PRIMARY KEY, created_at TEXT NOT NULL, status TEXT NOT NULL, summary TEXT); CREATE TABLE IF NOT EXISTS retail_matches(id TEXT PRIMARY KEY, batch TEXT NOT NULL, ordinal INTEGER NOT NULL, summary TEXT NOT NULL, trace TEXT); CREATE INDEX IF NOT EXISTS retail_match_idx ON retail_matches(batch,ordinal)");
  return {
    begin(id:string){db.prepare('INSERT INTO retail_batches VALUES (?,?,?,NULL)').run(id,new Date().toISOString(),'running');},
    add(batch:string,ordinal:number,result:Result) {
      const {trace,...summary}=result;
      const id=batch+':'+ordinal;
      db.prepare('INSERT INTO retail_matches VALUES (?,?,?,?,?)').run(id,batch,ordinal,JSON.stringify(summary),trace?JSON.stringify(trace):null);
      return id;
    },
    finish(id:string,summary:unknown){db.prepare("UPDATE retail_batches SET status='done',summary=? WHERE id=?").run(JSON.stringify(summary),id);},
    get(id:string){const v=db.prepare('SELECT summary,trace FROM retail_matches WHERE id=?').get(id);
      return v?{summary:JSON.parse(String(v.summary)) as Summary,trace:v.trace?JSON.parse(String(v.trace)):null}:null;},
    close(){db.close()},
  };
}
export function retailBatch(db:ReturnType<typeof openRetailMatches>,size:number,options:Options) {
  if(!Number.isSafeInteger(size)||size<1||size>20000)throw Error('Batch size must be 1–20000');
  // Validate engine options before creating a report.
  const first=runRetailMatch(options);
  const id=randomUUID();db.begin(id);
  const results:Record<Result['status'],number>={win:0,unresolved:0,'turn-limit':0,stalled:0,'invariant-failure':0};
  const assumptions:Record<string,number>={},moves:Record<string,number>={},ordered:Record<string,number>={};
  const review:Record<string,{count:number;id:string;seed:number}>={};
  let cleanWins=0,turns=0;
  for(let i=0;i<size;i++){
    const opts={...options,seed:(options.seed+i)>>>0};
    let r=i===0?first:runRetailMatch(opts);
    const key=r.detail??r.status;
    const needsTrace=r.status!=='win'&&!(key in review);
    if(needsTrace)r=runRetailMatch(opts,true);
    const mid=db.add(id,i+1,r);
    if(r.status!=='win'){
      if(key in review)review[key]!.count++;else review[key]={count:1,id:mid,seed:opts.seed};
    }
    results[r.status]++;turns+=r.turns;
    if(r.status==='win'&&!Object.keys(r.assumptions).length)cleanWins++;
    for(const [key,n] of Object.entries(r.assumptions))assumptions[key]=(assumptions[key]??0)+n;
    for(const [key,n] of Object.entries(r.coverage))moves[key]=(moves[key]??0)+n;
    for(const [key,n] of Object.entries(r.ordered))ordered[key]=(ordered[key]??0)+n;
  }
  const unseen=CATALOG.filter(x=>!moves['card:'+x.page]).map(x=>x.name);
  const summary={id,edition:PRINT_EDITION,engine:ENGINE,mode:options.mode,chatbotEligible:false,size,options,results,cleanWins,turns,
    cardsSeen:CATALOG.length-unseen.length,unseen,orderedPairsObserved:Object.keys(ordered).length,
    sigilCoverage:summarizeSigilCoverage(ordered),
    orderedPairs:Object.entries(ordered).sort((a,b)=>b[1]-a[1]),assumptions,review,moves};
  db.finish(id,summary);return summary;
}
export function replayRetail(db:ReturnType<typeof openRetailMatches>,id:string){
  const stored=db.get(id);if(!stored)throw Error('Retail match not found');
  if(stored.summary.engine!==ENGINE||stored.summary.edition!==PRINT_EDITION)throw Error('Use the original engine and card edition to replay');
  const {trace,...summary}=runRetailMatch(stored.summary.options,true);
  if(!isDeepStrictEqual(stored.summary,summary)||stored.trace&&!isDeepStrictEqual(stored.trace,trace))throw Error('Retail replay mismatch');
  return {id,replayedExactly:true,...summary,trace};
}
