import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { runMatch, FIXTURE_ONLY } from '../src/match.ts';
import type { MatchOptions, MatchResult,Policy } from '../src/match.ts';

export function openMatches(path:string) {
  if(path!==':memory:')mkdirSync(dirname(path),{recursive:true,mode:0o700});
  const db=new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS bot_batches(id TEXT PRIMARY KEY, created_at TEXT NOT NULL, status TEXT NOT NULL, summary TEXT); CREATE TABLE IF NOT EXISTS bot_matches(id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, ordinal INT NOT NULL, summary TEXT NOT NULL, trace TEXT); CREATE INDEX IF NOT EXISTS bot_batch_idx ON bot_matches(batch_id,ordinal)');
  return {
    begin(id:string){db.prepare('INSERT INTO bot_batches VALUES (?,?,?,NULL)').run(id,new Date().toISOString(),'running');},
    add(id:string,ordinal:number,result:MatchResult) {
      const {trace,...summary}=result;
      const mid=id+':'+ordinal;
      db.prepare('INSERT INTO bot_matches VALUES (?,?,?,?,?)').run(mid,id,ordinal,JSON.stringify(summary),trace?JSON.stringify(trace):null);
      return mid;
    },
    finish(id:string,summary:unknown){db.prepare("UPDATE bot_batches SET status='done',summary=? WHERE id=?").run(JSON.stringify(summary),id);},
    get(id:string){
      const row=db.prepare('SELECT summary,trace FROM bot_matches WHERE id=?').get(id);
      return row?{summary:JSON.parse(String(row.summary)),trace:row.trace?JSON.parse(String(row.trace)):null}:null;
    },
    close(){db.close();}
  };
}
export function runBatch(db:ReturnType<typeof openMatches>, games:number, seed:number, settings:Omit<MatchOptions,'seed'>){
  if(!Number.isSafeInteger(games)||games<1||games>100000)throw new Error('Games must be from 1 to 100000');
  // Validate configuration before saving a job.
  runMatch({seed,...settings});
  const id=randomUUID();db.begin(id);
  const summary={id,dataset:FIXTURE_ONLY,chatbotEligible:false,games,seed,completed:0,stall:0,turnLimit:0,invalid:0,totalTurns:0,
    longest:{turns:0,id:''},firstFindings:[] as {id:string;codes:string[]}[],coverage:{} as Record<string,number>,
    wins:Array.from({length:settings.players},()=>0),starts:Array.from({length:settings.players},()=>0)};
  for(let i=0;i<games;i++){
    const options={seed:(seed+i)>>>0,...settings};
    let match=runMatch(options);
    if(match.findings.length&&summary.firstFindings.length<10)match=runMatch(options,true);
    const mid=db.add(id,i+1,match);
    if(match.outcome==='completed')summary.completed++;
    else if(match.outcome==='stall')summary.stall++;
    else if(match.outcome==='invalid-state')summary.invalid++;
    else summary.turnLimit++;
    if(match.winner!==null)summary.wins[match.winner]!++;
    summary.starts[match.opener]!++;
    summary.totalTurns+=match.turns;
    if(match.turns>summary.longest.turns)summary.longest={turns:match.turns,id:mid};
    if(match.findings.length&&summary.firstFindings.length<10)summary.firstFindings.push({id:mid,codes:match.findings.map(x=>x.code)});
    for(const [k,n] of Object.entries(match.coverage))summary.coverage[k]=(summary.coverage[k]??0)+n;
  }
  db.finish(id,summary);return summary;
}
export function replayMatch(db:ReturnType<typeof openMatches>,id:string) {
  const row=db.get(id);if(!row)throw new Error('Match not found: '+id);
  const {trace,...summary}=runMatch(row.summary.options,true);
  if(!isDeepStrictEqual(summary,row.summary)||(row.trace&&!isDeepStrictEqual(row.trace,trace)))throw new Error('Match replay did not match saved result');
  return {...summary,id,replayedExactly:true,trace};
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [cmd,...args]=process.argv.slice(2);
  const db=openMatches(process.env.REPORT_DB??'data/reports.sqlite');
  try {
    if(cmd==='replay'&&args[0])console.log(JSON.stringify(replayMatch(db,args[0]),null,2));
    else if(cmd==='batch'){
      if(!args.includes('--fixtures'))throw new Error('Retail matches are not available yet. Use --fixtures only to test the runner with synthetic cards, or npm run retail -- coverage for real-card progress.');
      const defaults={games:500,seed:1,players:4,maxTurns:450,stallTurns:30};
      const numeric=args.filter(x=>x!=='--passive'&&x!=='--fixtures');
      const [games,seed,players,maxTurns,stallTurns]=Object.values(defaults).map((v,i)=>numeric[i]===undefined?v:Number(numeric[i])) as [number,number,number,number,number];
      const policies:Policy[]|undefined=args.includes('--passive')&&Number.isSafeInteger(players)&&players>=2&&players<=8?Array.from({length:players},()=> 'passive'):undefined;
      const settings={players,maxTurns,stallTurns,...(policies?{policies}:{})};
      console.log(JSON.stringify(runBatch(db,games,seed,settings),null,2));
    }else throw new Error('Usage: npm run bots -- batch [games] [seed] [players] [maxTurns] [stallTurns] --fixtures [--passive] | replay <match-id>');
  } catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}
  finally{db.close();}
}
