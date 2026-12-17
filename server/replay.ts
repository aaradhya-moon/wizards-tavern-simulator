import { openReports } from './reports.ts';
import { resolveDuel, VERSION } from '../src/rules.ts';
import { isDeepStrictEqual } from 'node:util';
const path=process.env.REPORT_DB??'data/reports.sqlite';
const [command,id]=process.argv.slice(2);
const reports=openReports(path);
try {
  if(command==='approve'&&id){reports.approve(id);console.log('Approved '+id)}
  else if(command==='export-reviewed') console.log(JSON.stringify(reports.list(true),null,2));
  else if(command==='export-csv'){
    const csv=(v:unknown)=>'"'+String(v).replaceAll('"','""')+'"';
    console.log('report_id,edition,created_at,attack_total,defense_total,outcome');
    for(const r of reports.list()) console.log([r.id,r.edition,r.createdAt,r.result.attackTotal,r.result.defenseTotal,r.result.outcome].map(csv).join(','));
  }
  else if(command==='run'&&id){
    const row=reports.get(id); if(!row)throw new Error('Report not found');
    if(row.edition!==VERSION)throw new Error('Use the recorded edition to replay');
    const result=resolveDuel(row.input);if(!isDeepStrictEqual(result,row.result))throw new Error('Replay differed');
    console.log(JSON.stringify({match:true,result},null,2));
  } else throw new Error('Usage: npm run replay -- run <id> | approve <id> | export-reviewed | export-csv');
} finally {reports.close()}
