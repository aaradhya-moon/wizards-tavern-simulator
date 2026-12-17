import { DatabaseSync } from 'node:sqlite';
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { VERSION, resolveDuel } from '../src/rules.ts';
import type { Duel, Result } from '../src/rules.ts';

export type Report = {id:string; createdAt:string; edition:string; approved:boolean; input:Duel; result:Result};
type Row={id:string;created_at:string;edition:string;approved:number;input:string;result:string};
export function openReports(path:string) {
  if(path!==':memory:') mkdirSync(dirname(path),{recursive:true,mode:0o700});
  const db=new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, created_at TEXT NOT NULL, edition TEXT NOT NULL, approved INTEGER NOT NULL DEFAULT 0, input TEXT NOT NULL, result TEXT NOT NULL)');
  const decode=(row:Row):Report=>({id:row.id,createdAt:row.created_at,edition:row.edition,approved:row.approved===1,input:JSON.parse(row.input),result:JSON.parse(row.result)});
  const get=(id:string)=>{const row=db.prepare('SELECT * FROM reports WHERE id=?').get(id) as Row|undefined;return row?decode(row):null};
  return {
    get,
    record(input:Duel) {
      if(typeof input?.id!=='string'||!/^[-_a-zA-Z0-9]{1,80}$/.test(input.id)) throw new Error('Invalid report ID');
      const old=get(input.id);
      if(old) {
        if(JSON.stringify(old.input)!==JSON.stringify(input)) throw new Error('Report ID already used for different inputs');
        return old;
      }
      const result=resolveDuel(input);
      db.prepare('INSERT INTO reports (id,created_at,edition,input,result) VALUES (?,?,?,?,?)').run(input.id,new Date().toISOString(),VERSION,JSON.stringify(input),JSON.stringify(result));
      return get(input.id)!;
    },
    list(approved=false) {
      const rows=(approved?db.prepare('SELECT * FROM reports WHERE approved=1 ORDER BY created_at,id'):db.prepare('SELECT * FROM reports ORDER BY created_at DESC,id LIMIT 100')).all() as Row[];
      return rows.map(decode);
    },
    approve(id:string){
      const row=get(id);
      if(!row || row.result.outcome==='unresolved') throw new Error('Missing report or unresolved ruling');
      db.prepare('UPDATE reports SET approved=1 WHERE id=?').run(id);
    },
    close(){db.close()}
  };
}
