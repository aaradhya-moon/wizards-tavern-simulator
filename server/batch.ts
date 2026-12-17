import { compareRolls } from '../src/rules.ts';
const counts={attacker:0,tie:0,defender:0};
for(let a=1;a<=20;a++) for(let d=1;d<=20;d++){
  const r=compareRolls(a,d);
  counts[r.hit?'attacker':a===d?'tie':'defender']++;
}
console.log(JSON.stringify({scenario:'All ordered standard opposed rolls',coverage:'400 unmodified roll pairs, not full games',...counts},null,2));
