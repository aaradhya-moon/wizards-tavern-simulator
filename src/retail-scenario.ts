import {compareRolls} from './rules.ts';
import {cardAt,SPECS,PRINT_EDITION} from './retail-cards.ts';
import type { Element } from './retail-cards.ts';
type PlayerInput={id:string;element:Element;hp?:number;mana?:number;hand:number[]};
type Player={id:string;element:Element;hp:number;mana:number;hand:number[];wands:number;staff:number;rage:number;amplify:number;armour:number[];stone:number;curse:number;spells:number};
type Action={type:'turn';player:string}|{type:'event';card:number;player?:string}|{type:'play';player:string;card:number;target?:string;attack?:number;defense?:number;counter?:number};
export type Scenario={players:PlayerInput[];actions:Action[]};
class Unresolved extends Error{}
function unresolved(message:string):never{throw new Unresolved(message);}
const elements=['Fire','Lightning','Nature','Wind','Ice','Earth','Dark','Light'] as const;
function resource(n:number){if(!Number.isInteger(n)||n<1||n>10)throw Error('Initial HP and mana must be integers from 1 to 10'); return n;}
export function runRetailScenario(s:Scenario){
  if(s.players.length<2||s.players.length>8||new Set(s.players.map(p=>p.id)).size!==s.players.length||
    new Set(s.players.map(p=>p.element)).size!==s.players.length) throw Error('Use two to eight unique players and wizard elements');
  const counts=new Map<number,number>();
  for(const page of [...s.players.flatMap(p=>p.hand),...s.actions.filter(a=>a.type==='event').map(a=>a.card)]){
    const card=cardAt(page);if(!card)throw Error('Unknown card page '+page);
    const num=(counts.get(page)??0)+1;if(num>card.copies)throw Error('Exceeds physical copies of '+card.name);counts.set(page,num);
  }
  const players:Player[]=s.players.map(p=>{
    if(!p.id||!elements.includes(p.element)||p.hand.length>4)throw Error('Invalid player setup');
    if(p.hand.some(page=>cardAt(page)?.kind==='event'))throw Error('Event cards are drawn from their own pile');
    return {...p,hand:[...p.hand],hp:resource(p.hp??10),mana:resource(p.mana??10),wands:0,staff:0,rage:0,amplify:0,armour:[],stone:0,curse:0,spells:0};
  });
  const trace: unknown[]=[];
  let current='';
  const get=(id:string|undefined)=>{const p=players.find(p=>p.id===id);if(!p)throw Error('Unknown target '+id);return p;};
  const cost=(p:Player,page:number)=>{
    const spec=SPECS[page]!;
    const mana=p.element===spec.element?spec.elementMana??spec.mana:spec.mana;
    if(mana>p.mana)throw Error('Insufficient mana');
    if(mana>0&&mana===p.mana)unresolved('Card would exhaust mana; resolution relative to turn end needs a ruling');
    return mana;
  };
  const remove=(p:Player,page:number)=>{
    const index=p.hand.indexOf(page);if(index<0)throw Error('Card not in hand: '+page);
    p.hand.splice(index,1);
  };
  const applyDamage=(p:Player,raw:number)=>{
    const amount=Math.max(0,raw-p.armour.reduce((n,x)=>n+x,0));
    p.hp=Math.max(0,p.hp-amount);
    if(amount>0)p.rage=0;
    return amount;
  };
  for(const a of s.actions){
    try {
      if(a.type==='turn'){
        const p=get(a.player); if(p.hp===0)unresolved('Wizard-specific revival is not implemented in the targeted scenario runner.');
        current=p.id;p.spells=0;p.stone=0;p.armour=[];p.curse=0;
        trace.push({type:'turn',player:p.id});continue;
      }
      const meta=cardAt(a.card),spec=SPECS[a.card];
      if(!meta)throw Error('Unknown card '+a.card);
      if(!spec)unresolved(meta.name+' has not been implemented');
      if(a.type==='event'){
        if(meta.kind!=='event')throw Error('Not an Event card');
        if(spec.effect==='restore-event'){
          if(players.some(p=>p.hp===0))unresolved('Restoration with a knocked-out wizard needs revival timing');
          for(const p of players)p.hp=Math.min(10,p.hp+spec.amount);
        } else if(spec.effect==='curse-event')get(a.player).curse=spec.amount;
        else unresolved('Missing event implementation');
        trace.push({type:'event',card:meta.name,page:meta.page});continue;
      }
      if(!spec)throw Error('Missing specification');
      const p=get(a.player);
      if(p.id!==current||p.hp===0)throw Error('This fixture is not on the caster’s turn');
      if(meta.kind==='event'||spec.effect==='block'||spec.effect==='swirl')throw Error('Card must be played inside its trigger window');
      if(meta.kind==='spell'&&p.spells===2)throw Error('Two spells have already been cast');
      if(!p.hand.includes(meta.page))throw Error('Card not in hand');
      const amount=spec.amount+(p.element===spec.element?(spec.bonus??0):0), mana=cost(p,meta.page);
      const t=(spec.effect==='attack'||spec.effect==='heal-spell')?get(a.target):null;
      if(t&&t.hp===0)unresolved('Interaction with a knocked-out wizard needs a ruling');
      if(spec.effect==='attack'&&t?.id===p.id)throw Error('Standard attack targets another wizard');
      if(spec.effect==='attack'&&t&&(p.staff>0&&p.amplify>0))unresolved('Confirm whether Amplify and Staff of Might stack on one hit.');
      if(spec.effect==='amplify'&&p.amplify)unresolved('Amplify stacking or refresh has not been approved.');
      if(spec.effect==='rage'&&p.rage)unresolved('Rage stacking or refresh has not been approved.');
      if(spec.effect==='ice-armour'&&p.armour.length>=2)throw Error('Ice Armour can stack up to two times');
      const counter=a.counter===undefined?null:cardAt(a.counter);
      const cs=a.counter===undefined?null:SPECS[a.counter];
      let counterCost=0;
      if(a.counter!==undefined){
        if(spec.effect!=='attack'||!t)throw Error('Counter supplied outside the targeted attack window');
        if(!counter||!t.hand.includes(a.counter))throw Error('Counter not in defender hand');
        if(!cs)unresolved(counter.name+' counter timing has not been implemented');
        if(cs.effect!=='block'&&cs.effect!=='swirl')throw Error('Not a supported attack response');
        if(cs.effect==='swirl'&&(p.staff||p.amplify))unresolved('Confirm whether Swirl reflects the base amount or additional attack damage.');
        if(cs.effect==='block'&&p.amplify)unresolved('Confirm whether an automatic block consumes Amplify.');
        counterCost=cost(t,counter.page);
      }
      const rolls=spec.effect==='attack'&&t&&cs?.effect!=='block'
        ?compareRolls(a.attack??NaN,a.defense??NaN,p.rage+2*p.wands,t.stone-t.curse):null;
      p.mana-=mana;remove(p,meta.page);if(meta.kind==='spell')p.spells++;
      const frame:Record<string,unknown>={type:'card',card:meta.name,page:meta.page,player:p.id,mana,...(t?{target:t.id}:{})};
      if(spec.effect==='attack'&&t){
        if(counter){t.mana-=counterCost;remove(t,counter.page);frame.counter=counter.name;}
        const boost=p.amplify+2*p.staff;p.amplify=0;
        if(rolls)Object.assign(frame,rolls);
        if(cs?.effect==='block'){Object.assign(frame,{hit:false,result:'automatic-block',damage:0});}
        else if(rolls?.hit)Object.assign(frame,{result:'hit',damage:applyDamage(t,amount+boost),recipient:t.id});
        else if(cs?.effect==='swirl')Object.assign(frame,{result:'reflect',damage:applyDamage(p,amount),recipient:p.id});
        else Object.assign(frame,{result:'roll-block',damage:0});
      } else if(spec.effect==='amplify')p.amplify=amount;
      else if(spec.effect==='rage')p.rage=amount;
      else if(spec.effect==='ice-armour')p.armour.push(amount);
      else if(spec.effect==='stone-form')p.stone+=amount;
      else if(spec.effect==='rejuvenate'){p.hp=Math.min(10,p.hp+amount);p.mana=Math.min(10,p.mana+amount);}
      else if(spec.effect==='heal-spell'&&t)t.hp=Math.min(10,t.hp+amount);
      else if(spec.effect==='heal-item')p.hp=Math.min(10,p.hp+amount);
      else if(spec.effect==='mana-item')p.mana=Math.min(10,p.mana+amount);
      else if(spec.effect==='attack-damage-item')p.staff++;
      else if(spec.effect==='attack-roll-item')p.wands++;
      else unresolved('Missing implementation: '+meta.name);
      trace.push(frame);
    }catch(e){
      if(e instanceof Unresolved)return {edition:PRINT_EDITION,status:'unresolved' as const,message:e.message,trace,players,chatbotEligible:false};
      throw e;
    }
  }
  return {edition:PRINT_EDITION,status:'resolved' as const,trace,players,chatbotEligible:false};
}
