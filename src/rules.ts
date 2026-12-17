export const VERSION = '2026-12-02-standard-core-1';
export type Resource = 'mana' | 'hp';
export type Duel = {id:string; attacker:number; defender:number; cost:number; resource:Resource;
  power:number; attack:number; defense:number; attackBonus:number; defenseBonus:number;
  attackerMana:number; attackerHp:number; defenderHp:number; attackerGems:number;
  defenderGems:number; spellNumber:number};
export type Result = ReturnType<typeof resolveDuel>;

function integer(label:string,n:number,lo:number,hi:number) {
  if(!Number.isInteger(n) || n<lo || n>hi) throw new Error(label+' must be an integer from '+lo+' to '+hi);
}

export function compareRolls(attack:number,defense:number,attackBonus=0,defenseBonus=0) {
  integer('Attack roll',attack,1,20); integer('Defense roll',defense,1,20);
  integer('Attack modifier',attackBonus,-100,100); integer('Defense modifier',defenseBonus,-100,100);
  const attackTotal=attack+attackBonus, defenseTotal=defense+defenseBonus;
  return {attackTotal,defenseTotal,hit:attackTotal>defenseTotal};
}

export function resolveDuel(d:Duel) {
  if(!d || typeof d!=='object') throw new Error('Provide a duel');
  if(d.resource!=='mana' && d.resource!=='hp') throw new Error('Choose mana or HP cost');
  integer('Attacker',d.attacker,1,8); integer('Defender',d.defender,1,8);
  if(d.attacker===d.defender) throw new Error('This standard attack requires another wizard');
  integer('Spell number',d.spellNumber,1,2);
  integer('Cost',d.cost,0,10); integer('Spell power',d.power,0,100);
  integer('Attacker mana',d.attackerMana,0,10); integer('Attacker HP',d.attackerHp,1,10);
  integer('Defender HP',d.defenderHp,1,10); integer('Attacker gems',d.attackerGems,0,4);
  integer('Defender gems',d.defenderGems,0,4);
  if(d.cost>(d.resource==='mana'?d.attackerMana:d.attackerHp)) throw new Error('Attacker cannot afford that cost');
  const attackerMana=d.attackerMana-(d.resource==='mana'?d.cost:0);
  const attackerHp=d.attackerHp-(d.resource==='hp'?d.cost:0);
  const roll=compareRolls(d.attack,d.defense,d.attackBonus,d.defenseBonus);
  const costExhausts=(d.cost>0 && (d.resource==='mana'?attackerMana:attackerHp)===0);
  // The print book doesn't specify whether a spell costing the last resource
  // resolves before the turn ends. Preserve the decision point for review.
  if(costExhausts) return {...roll, hit:null, outcome:'unresolved' as const, attackerMana,attackerHp,
    defenderHp:d.defenderHp, attackerGems:d.attackerGems, defenderGems:d.defenderGems,
    source:'Rulebook PDF pp. 10–12',note:'Cost reaches zero. Resolve spell-versus-turn-end timing from approved card text or a ruling.'};
  const defenderHp=Math.max(0,d.defenderHp-(roll.hit?d.power:0));
  const knockedOut=defenderHp===0;
  const attackerGems=d.attackerGems+Number(knockedOut);
  const defenderGems=d.defenderGems-(knockedOut&&d.defenderGems>0?1:0);
  const outcome=attackerGems===5?'winner':knockedOut?'knockout':roll.hit?'hit':'block';
  return {...roll,outcome,attackerMana,attackerHp,defenderHp,attackerGems,defenderGems,
    source:knockedOut?'Rulebook PDF pp. 7–8, 10, 12, 14':'Rulebook PDF pp. 11–13',
    note:outcome==='knockout'?'Apply the wizard-specific revival rule before continuing. This demo does not apply it.':
         outcome==='winner'?'The attacker reaches five gems and wins.':
         roll.hit?'The defender takes damage equal to the spell power.':'The defender blocks. A tie counts as a block.'};
}

export function demo(id='demo'):Duel {
  return {id,attacker:1,defender:2,cost:2,resource:'mana',power:3,attack:13,defense:13,
    attackBonus:0,defenseBonus:0,attackerMana:10,attackerHp:10,defenderHp:10,attackerGems:0,defenderGems:0,spellNumber:1};
}
