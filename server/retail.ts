import { readFileSync } from 'node:fs';
import { sigilCandidates,sigilIndex } from '../src/sigil-coverage.ts';
import { coverage } from '../src/retail-cards.ts';
import { runRetailScenario } from '../src/retail-scenario.ts';
import { openRetailMatches,retailBatch,replayRetail } from './retail-matches.ts';
const [command,...args]=process.argv.slice(2);
const print=(value:unknown)=>console.log(JSON.stringify(value,null,2));
try {
  if(command==='sigils')print(sigilIndex());
  else if(command==='sigil-candidates')print({interpretation:'Both orders are candidates for testing, not a claim of legality.',orders:sigilCandidates()});
  else if(command==='coverage')print({...coverage(),note:'Counts the separate verified scripted-scenario lab, not all full-match handlers.'});
  else if(command==='scenario'&&args[0])print(runRetailScenario(JSON.parse(readFileSync(args[0],'utf8'))));
  else if(command==='full'||command==='replay'){
    const db=openRetailMatches(process.env.REPORT_DB??'data/reports.sqlite');
    try {
      if(command==='replay'&&args[0])print(replayRetail(db,args[0]));
      else if(command==='full'){
        const values=args.filter(a=>a!=='--preview');
        if(values.length>4||values.some(a=>!/^[0-9]+$/.test(a)))throw Error('Invalid full-match arguments');
        const size=Number(values[0]??50),seed=Number(values[1]??100),seats=Number(values[2]??4),maxTurns=Number(values[3]??450);
        print(retailBatch(db,size,{seed,seats,maxTurns,mode:args.includes('--preview')?'preview':'strict'}));
      } else throw Error('Pass a match ID to replay.');
    } finally {db.close()}
  }
  else throw Error('Usage: npm run retail -- sigils | sigil-candidates | coverage | scenario <input.json> | full [games] [seed] [seats] [maxTurns] [--preview] | replay <match-id>');
} catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}
