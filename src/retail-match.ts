import {CATALOG,PRINT_EDITION,cardAt} from './retail-cards.ts';
import type {Element} from './retail-cards.ts';
import {compareRolls} from './rules.ts';
export const ENGINE='full-retail-preview-v1';
export const ELEMENTS:Element[]=['Fire','Lightning','Nature','Wind','Ice','Earth','Dark','Light'];
export const COST:Record<number,number>={
  1:1,9:2,17:2,25:3,31:1,39:2,47:2,55:3,61:0,69:2,77:0,85:3,91:1,99:2,107:2,115:3,121:1,129:2,
  137:2,145:3,151:1,159:2,167:2,175:3,181:1,189:2,197:0,205:3,211:1,219:2,227:2,235:3,
};
const REACTION = new Set([107,219,235,259,267]);
const ACTIVATED = new Set([253,255,265,271,275,277,279,281,283,285,287]);
const SINGLE = new Set([1,17,31,55,115,137,167,227]);
const GROUP = new Set([9,99,145,205]);
const SUPPORT = new Set([25,47,61,69,77,85,91,121,129,151,159,175,181,189,197,211]);
const DMG:Record<number,number>={1:1,9:2,17:2,31:1,39:2,55:3,99:1,115:2,137:2,145:2,167:2,205:1,227:2};
const sourceElement=(page:number):Element|undefined=>page<241?ELEMENTS.find((_,i)=>page>=i*30+1&&page<(i+1)*30+1):undefined;
export type Mode='strict'|'preview';
export type Options={seed:number;seats:number;maxTurns:number;mode:Mode};
export type Card={page:number;id:number};
export type Player = {
  seat:number;element:Element;hp:number;mana:number;gems:number;hand:Card[];items:Card[];
  revive:boolean;reviveAt:number;skip:boolean;acidBy:number|null;spellShield:boolean;manaLocked:boolean;recharge:boolean;
  rage:number;amplify:number;frost:number;stone:number;acid:number;curse:number;
  armour:number[];thorns:number[];petrify:number|null;dragonRound:number;focus:number;
  frenzy:boolean;spellCount:number;pendantUsed:boolean;
};
type Step={turn:number;round:number;kind:string;data:Record<string,unknown>};
class NeedsRuling extends Error{}
const bounded=(n:number,min:number,max:number,label:string)=>{if(!Number.isSafeInteger(n)||n<min||n>max)throw Error(label+' must be an integer from '+min+' to '+max);};
const init=(element:Element,seat:number):Player=>({
  seat,element,hp:10,mana:10,gems:0,hand:[],items:[],revive:false,reviveAt:0,skip:false,acidBy:null,spellShield:false,manaLocked:false,recharge:false,
  rage:0,amplify:0,frost:0,stone:0,acid:0,curse:0,armour:[],thorns:[],petrify:null,dragonRound:0,focus:0,
  frenzy:false,spellCount:0,pendantUsed:false,
});
const max10=(n:number)=>Math.min(10,Math.max(0,n));
const count=(p:Player,page:number)=>p.items.filter(c=>c.page===page).length;
export class RetailMatch {
  readonly options:Options;
  readonly players:Player[];
  readonly all:Card[];
  readonly trace:Step[]=[];
  readonly coverage:Record<string,number>={};
  readonly assumptions:Record<string,number>={};
  readonly ordered:Record<string,number>={};
  readonly forcedRolls:number[];
  drawPile:Card[];
  eventPile:Card[];
  discard:Card[]=[];
  eventDiscard:Card[]=[];
  activeEvents:{card:Card;owner:number|null;expireRound?:number}[]=[];
  eventResolving:Card[]=[];
  turn=0;
  round=1;
  direction=1;
  active=0;
  phaseSeats=new Set<number>();
  winner:number|null=null;
  reactions=true;
  lastAction:number|null=null;
  state:number;
  idle=0;
  private readonly withTrace:boolean;

  constructor(options:Options,withTrace=false,rolls:number[]=[]){
    bounded(options.seed,0,0xFFFFFFFF,'Seed');bounded(options.seats,2,8,'Seats');bounded(options.maxTurns,1,10000,'Max turns');
    if(options.mode!=='strict'&&options.mode!=='preview')throw Error('Mode must be strict or preview');
    this.options={...options};this.withTrace=withTrace;this.state=options.seed>>>0;this.forcedRolls=[...rolls];
    this.all=CATALOG.flatMap(c=>Array.from({length:c.copies},(_,i)=>({page:c.page,id:c.page+i*2})));
    this.drawPile=this.shuffle(this.all.filter(c=>c.page<289));
    this.eventPile=this.shuffle(this.all.filter(c=>c.page>=289));
    this.players=this.shuffle(ELEMENTS).slice(0,options.seats).map(init);
    this.active=this.high(this.players,'initiative').seat;
    for(const p of this.players)this.fill(p);
    this.log('setup',{active:this.active,wizards:this.players.map(p=>p.element),physicalCards:this.all.length});
  }

  log(kind:string,data:Step['data']={}){
    this.coverage[kind]=(this.coverage[kind]??0)+1;
    if(this.withTrace)this.trace.push({turn:this.turn,round:this.round,kind,data:Object.fromEntries(Object.entries(data).filter(([,v])=>v!==undefined))});
  }
  played(page:number,kind:string) {
    this.log('card:'+page,{name:cardAt(page)?.name,kind});
    if(this.lastAction!==null){const k=this.lastAction+'>'+page;this.ordered[k]=(this.ordered[k]??0)+1;}
    this.lastAction=page;
  }
  ruling(code:string,detail:string){
    this.log('ruling:'+code,{detail});
    if(this.options.mode==='strict')throw new NeedsRuling(code+': '+detail);
    this.assumptions[code]=(this.assumptions[code]??0)+1;
  }
  rng(){
    this.state=(this.state+0x6D2B79F5)>>>0;let t=this.state;
    t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;
  }
  shuffle<T>(items:readonly T[]):T[]{
    const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(this.rng()*(i+1));[a[i],a[j]]=[a[j]!,a[i]!];}return a;
  }
  roll(reason:string,p?:Player){
    const value=this.forcedRolls.shift()??1+Math.floor(this.rng()*20);
    bounded(value,1,20,'Scripted roll');this.log('roll:'+reason,{seat:p?.seat,value});return value;
  }
  high(people:Player[],reason:string,lowest=false):Player{
    if(!people.length)throw Error('No eligible player for '+reason);
    for(let j=0;people.length>1&&j<32;j++){
      const rolls=people.map(p=>({p,n:this.roll(reason,p)}));
      const best=(lowest?Math.min:Math.max)(...rolls.map(r=>r.n));
      people=rolls.filter(v=>v.n===best).map(r=>r.p);
      if(reason!=='initiative'&&reason!=='event-tiebreak'&&people.length>1)this.ruling(reason+'-tie','The card does not specify a tie. Preview rerolls only the tied players.');
    }
    if(people.length>1)throw Error('Tiebreak safety cutoff');
    return people[0]!;
  }
  others(p:Player){return this.players.filter(q=>q.seat!==p.seat&&!q.revive);}
  match(p:Player,e:Element|undefined){return !!e&&p.focus<=this.round&&(p.element===e||count(p,283)>0);}
  printed(p:Player,page:number){return this.match(p,sourceElement(page));}
  handMax(){return this.activeEvents.some(e=>e.card.page===301)?5:4;}
  supply(){
    if(!this.drawPile.length&&this.discard.length){
      this.ruling('deck-reshuffle','General draw-pile exhaustion is not detailed in the setup rules. Preview reshuffles the Spell/Item discard pile.');
      this.drawPile=this.shuffle(this.discard.splice(0));this.log('reshuffle');
    }
  }
  takeTop(p?:Player):Card|undefined{
    this.supply();const c=this.drawPile.shift();
    if(c&&p&&count(p,255)&&!p.pendantUsed&&this.drawPile.length&&this.value(c,p)<2){
      p.pendantUsed=true;this.drawPile.push(c);
      const next=this.drawPile.shift();this.log('pendant-choice',{player:p.seat,bottom:c.page,takes:next?.page});return next;
    }
    return c;
  }
  draw(p:Player,n=1){
    for(let i=0;i<n;i++){const c=this.takeTop(p);if(!c)break;p.hand.push(c);this.log('draw',{seat:p.seat,card:c.page,id:c.id});}
  }
  fill(p:Player){if(!p.revive&&p.hand.length<this.handMax())this.draw(p,this.handMax()-p.hand.length);}
  fillAll(){for(const p of this.players)this.fill(p);}
  activeFor(p:Player,page:number){return this.activeEvents.some(e=>e.card.page===page&&e.owner===p.seat);}
  use(p:Player,c:Card,dest:'discard'|'items'|'held'='discard'){
    const i=p.hand.findIndex(x=>x.id===c.id);if(i<0)throw Error('Card not in hand '+c.page);
    p.hand.splice(i,1);if(dest==='discard')this.discard.push(c);else if(dest==='items')p.items.push(c);
  }
  isDestroyed(p:Player){
    this.discard.push(...p.items.splice(0));
    for(const e of this.activeEvents.filter(e=>e.owner===p.seat))this.expire(e.card.id);
  }
  expire(id:number) {
    const i=this.activeEvents.findIndex(e=>e.card.id===id);if(i<0)return;
    const [e]=this.activeEvents.splice(i,1);this.eventDiscard.push(e!.card);
  }
  clearEvents(){for(const e of [...this.activeEvents])this.expire(e.card.id);for(const p of this.players){p.curse=0;p.dragonRound=0;}}
  mana(p:Player,delta:number){
    if(delta>0&&p.manaLocked)return;
    const before=p.mana;p.mana=max10(p.mana+delta);
    if(before>0&&p.mana===0)p.recharge=true;
    if(p.mana>0)p.recharge=false;
  }
  heals(p:Player,hp:number){if(!p.revive)p.hp=max10(p.hp+hp);}
  win(p:Player){if(p.gems>=5){this.winner=p.seat;this.log('win',{seat:p.seat,gems:p.gems});}}
  damage(p:Player,amount:number,by:Player|null,kind:'spell'|'item'|'event'|'ability',floor=0){
    if(p.revive||amount<=0||this.winner!==null)return 0;
    if(kind==='spell')amount=Math.max(0,amount-p.armour.reduce((n,v)=>n+v,0));
    if(amount<=0)return 0;
    const before=p.hp;p.hp=Math.max(floor,before-amount);
    if(p.hp<before)p.rage=0;
    this.log('damage',{target:p.seat,by:by?.seat,kind,raw:amount,damage:before-p.hp,hp:p.hp});
    if(p.hp===0){
      if(!by)this.ruling('uncredited-knockout','No player delivered this event knockout. Preview awards no gold gem.');
      p.revive=true;p.reviveAt=this.round+1;
      this.discard.push(...p.hand.splice(0));this.isDestroyed(p);
      // Player feats award a gem. Preview represents the centre as a supply, not a component count.
      if(by&&by.seat!==p.seat){if(p.gems>0)p.gems--;by.gems++;this.win(by);}
      this.log('knockout',{target:p.seat,by:by?.seat,gems:by?.gems});
    }
    return before-p.hp;
  }
  refillHand(p:Player){this.discard.push(...p.hand.splice(0));this.fill(p);}
  search(p:Player,pile:Card[],pred:(c:Card)=>boolean,count:number){
    for(let i=0;i<count;i++){
      const best=this.best(p,pile.filter(pred));if(!best)break;
      pile.splice(pile.findIndex(c=>c.id===best.id),1);p.hand.push(best);
      this.log('search',{player:p.seat,card:best.page,quantity:i+1});
    }
  }
  revive(p:Player){
    const oldMana=p.mana;p.revive=false;p.reviveAt=0;p.hp=10;p.skip=false;p.spellShield=false;p.frost=0;p.acid=0;p.acidBy=null;p.curse=0;
    p.rage=0;p.amplify=0;p.stone=0;p.armour=[];p.thorns=[];p.petrify=null;p.dragonRound=0;p.focus=0;p.manaLocked=false;
    const others=this.others(p);this.log('revival:'+p.element,{seat:p.seat,source:'Rulebook PDF p. 7 and card PDF pp. 342–356'});
    if(p.element==='Fire'){this.search(p,this.drawPile,c=>sourceElement(c.page)==='Fire',this.handMax());this.drawPile=this.shuffle(this.drawPile);}
    if(p.element==='Dark'){
      this.search(p,this.discard,c=>c.page<241,this.handMax());
      const q=others.find(w=>w.element==='Fire');if(q){const tmp=q.element;q.element=p.element;p.element=tmp;this.log('wizard-swap',{seats:[p.seat,q.seat]});}
    }
    if(p.element==='Earth'){
      for(const q of others){this.mana(q,-1);const c=this.worst(q,q.hand);if(c)this.use(q,c);}
      for(const q of this.players)this.discard.push(...q.items.splice(0));
    }
    if(p.element==='Nature')for(const q of others)if(!q.hand.some(c=>sourceElement(c.page)==='Nature')){
      this.damage(q,1,p,'ability');this.mana(q,-2);
    }
    if(p.element==='Lightning')for(const q of others)this.mana(q,-Math.min(oldMana,4));
    if(p.element==='Light'){
      const total=Array.from({length:8},()=>this.roll('light-revival',p)).reduce((a,b)=>a+b,0);
      if(total>=100){
        const eligible=others.filter(q=>q.gems>0).sort((a,b)=>b.gems-a.gems||a.seat-b.seat);
        if(eligible.length<2)this.ruling('light-short-targets','The two-target gem steal does not say what to do if fewer than two rivals have gems. Preview steals only available gems.');
        for(const q of eligible.slice(0,2)){q.gems--;p.gems++;}
        this.win(p);
      }
    }
    if(p.element==='Wind'){
      for(const q of others){const card=this.best(p,q.hand);if(!card||p.hand.length>=this.handMax())continue;
        q.hand.splice(q.hand.indexOf(card),1);p.hand.push(card);this.draw(q,1);}
    }
    this.fill(p);
    if(p.element==='Ice'){
      for(const q of others)q.focus=this.round+1;
      for(let i=0;i<2;i++){
        const from=this.worst(p,p.hand),to=this.best(p,this.discard);
        if(!from||!to||this.value(to,p)<=this.value(from,p))break;
        p.hand.splice(p.hand.indexOf(from),1,to);this.discard.splice(this.discard.indexOf(to),1,from);
      }
    }
    this.fillAll();
  }
  value(c:Card,p:Player):number{
    const x=c.page;
    if(SINGLE.has(x)||GROUP.has(x)||x===39)return (DMG[x]??1)+(this.printed(p,x)?1:0)+(GROUP.has(x)?1:0);
    if(x===247)return p.mana<=6?9:3;
    if(x===241||x===211||x===61)return p.hp<=7?7:3;
    if(x===283)return 9;
    if(ACTIVATED.has(x))return 5;
    if(REACTION.has(x))return 3;
    return x>=289?2:2.5;
  }
  best(p:Player,c:Card[]){return c.slice().sort((a,b)=>this.value(b,p)-this.value(a,p)||a.page-b.page||a.id-b.id)[0];}
  worst(p:Player,c:Card[]){return c.slice().sort((a,b)=>this.value(a,p)-this.value(b,p)||b.page-a.page||b.id-a.id)[0];}
  target(p:Player,attack=true){
    return this.others(p).filter(q=>!attack||!q.spellShield).sort((a,b)=>{
      const prefersSupply=p.seat%2===1;
      return (prefersSupply?Number(a.gems>0)-Number(b.gems>0):0)||a.hp-b.hp||b.gems-a.gems||a.seat-b.seat;
    })[0];
  }
  costs(p:Player,page:number,forced=false){
    const base=COST[page]??0;
    const mana=forced?0:p.frenzy?1:[25,175,235].includes(page)&&this.printed(p,page)?base-1:base;
    const hp=page===77||page===197||(page===181&&!this.printed(p,page))?1:0;
    return {mana,hp};
  }
  afford(p:Player,c:Card,forced=false){
    const {mana,hp}=this.costs(p,c.page,forced);return p.mana>=mana&&p.hp>=hp;
  }
  pay(p:Player,page:number,forced=false){
    const {mana,hp}=this.costs(p,page,forced);
    if(mana>p.mana||hp>p.hp)throw Error('Illegal unaffordable card '+page);
    if(mana>0&&mana===p.mana)this.ruling('last-mana','The book ends the turn at empty mana but does not order exhaustion against a pending spell. Preview resolves the paid effect first.');
    if(hp>0&&hp===p.hp)this.ruling('last-hp','The book does not order self-knockout cost against a pending spell. Preview resolves knockout first.');
    this.mana(p,-mana);if(hp)this.damage(p,hp,p,'ability');
    this.log('pay',{seat:p.seat,mana,hp,card:page});
  }
  reaction(p:Player,t:Player,page:number,raw:number,already:number[]=[]){
    const cards=t.hand.filter(c=>already.includes(c.page)&&(c.page>=241||this.afford(t,c)));
    const chosen=cards.sort((a,b)=>[259,219,107,235,267,121].indexOf(a.page)-[259,219,107,235,267,121].indexOf(b.page))[0];
    if(!chosen||!this.reactions||t.revive)return null;
    if(!raw&&[259,219,235].includes(chosen.page))return null;
    this.use(t,chosen);if(chosen.page<241)this.pay(t,chosen.page);
    this.played(chosen.page,'reaction');this.log('respond:'+chosen.page,{attacker:p.seat,defender:t.seat,against:page});
    this.fill(t);return chosen.page;
  }
  attack(p:Player,t:Player,page:number,raw:number,opts:{forced?:boolean;attackRoll?:number;consumeAmplify?:boolean;spell?:boolean}={}){
    if(t.revive||t.spellShield||this.winner!==null)return false;
    const spell=opts.spell??true;
    if(t.thorns.length){
      const retaliation=t.thorns.reduce((n,v)=>n+v,0);
      if(p.hp<=retaliation)this.ruling('lethal-thorns-order','Preview applies lethal Thorns before resolving the triggering attack.');
      this.damage(p,retaliation,t,'ability');
    }
    if(p.revive||this.winner!==null)return false;
    const potion=p.hand.find(c=>c.page===269);
    const damageMods=p.amplify+2*count(p,265)+count(p,253)+(this.activeFor(p,303)?2:0)+(potion?3:0);
    if(potion){this.use(p,potion);this.played(269,'attack-item');this.fill(p);}
    if((opts.consumeAmplify??true)&&p.amplify)p.amplify=0;
    const answer=p.petrify===t.seat?null:this.reaction(p,t,page,raw,spell?[259,219,107,121]:[259,219]);
    if(answer===121)p.frost=this.printed(t,121)?4:3;
    if(answer===259||answer===219){this.log('blocked:auto',{page,answer,target:t.seat});return false;}
    const attackDie=opts.attackRoll??(spell&&count(p,287)?Math.max(this.roll('attack',p),this.roll('dual-blades',p)):this.roll('attack',p));
    const attackMod=p.rage+2*count(p,271)-p.frost;
    let hit:boolean;
    if(p.petrify===t.seat){p.petrify=null;hit=true;this.log('petrified-no-defense',{target:t.seat});}
    else{
      const potionDefense=this.reaction(p,t,page,raw,[267]);
      const defenseDie=spell&&count(t,275)?Math.max(this.roll('defense',t),this.roll('cloak',t)):this.roll('defense',t);
      const defenseMod=t.stone-t.frost-t.acid-t.curse+(potionDefense===267?3:0);
      const compared=compareRolls(attackDie,defenseDie,attackMod,defenseMod);hit=compared.hit;
      this.log(hit?'opposed-hit':compared.attackTotal===compared.defenseTotal?'opposed-tie':'opposed-block',{page,attacker:p.seat,target:t.seat,attackDie,defenseDie,...compared});
    }
    if(hit){
      if(this.reaction(p,t,page,raw,[235])===235){
        if(t.armour.length&&damageMods)this.ruling('absorb-armour-order','Preview restores the HP the hit would cause after armour and attack-damage modifiers.');
        this.heals(t,Math.max(0,raw+damageMods-(spell?t.armour.reduce((n,v)=>n+v,0):0)));
        this.log('absorbed',{target:t.seat});return false;
      }
      this.damage(t,raw+damageMods,p,spell?'spell':'item');
      if(count(p,285))this.heals(p,count(p,285));
      return true;
    }
    if(answer===107){
      if(damageMods)this.ruling('swirl-bonus','Swirl does not specify which damage bonuses are reflected. Preview reflects the modified damage.');
      this.damage(p,raw+damageMods,t,'spell');
    }
    return false;
  }
  spell(p:Player,c:Card,target?:Player,forced=false,depth=0){
    if(depth>4)throw Error('Nested spell safety cutoff');
    const x=c.page,m=this.printed(p,x)?1:0,raw=(DMG[x]??0)+m;
    if(REACTION.has(x))throw Error('Response window only');
    if(!forced&&p.spellCount>=(p.frenzy?(this.printed(p,77)?4:3):2))throw Error('Spell limit exceeded');
    this.use(p,c);this.pay(p,x,forced);this.played(x,'spell');
    if(this.activeEvents.some(e=>e.card.page===311))this.log('jester-sound',{player:p.seat});
    if(!forced)p.spellCount++;if(p.revive||this.winner!==null)return;
    if(SINGLE.has(x)){
      if(!target||target.revive||target.spellShield)throw Error('Illegal single target');
      if(this.attack(p,target,x,raw)&&x===137&&!target.revive){target.skip=true;target.spellShield=true;}
    } else if(GROUP.has(x)){
      this.ruling('group-attack-roll-order','General combat describes one defender, not an all-player spell. Preview uses one shared caster roll and a separate defense for each eligible opponent.');
      if(x===99){this.direction*=-1;this.log('reverse');}
      const roll=count(p,287)?Math.max(this.roll('group-attack',p),this.roll('dual-blades',p)):this.roll('group-attack',p);
      if(p.amplify||p.hand.some(c=>c.page===269))this.ruling('group-next-damage-boost','Preview applies the next-hit damage boost to the first defended target only.');
      for(const q of this.others(p).filter(q=>!q.spellShield))if(this.attack(p,q,x,raw,{attackRoll:roll})&&x===205&&!q.revive){
        if(q.acid&&q.acidBy!==p.seat)this.ruling('acid-overlap','Acid Splash cannot stack, but two different casters create different expiration times. Preview replaces the earlier debuff.');
        q.acid=3+m;q.acidBy=p.seat;
      }
    } else if(x===39){
      for(const q of this.others(p).filter(q=>!q.spellShield))if(this.roll('thunderstorm',q)<=10)this.damage(q,raw,p,'spell');
    } else if(x===25){if(p.rage)this.ruling('rage-repeat','Preview refreshes Rage instead of stacking it.');p.rage=4+m;}
    else if(x===47){if(p.amplify)this.ruling('amplify-repeat','Preview refreshes Amplify instead of stacking it.');p.amplify=1+m;}
    else if(x===61){this.heals(p,2+m);this.mana(p,2+m);}
    else if(x===69){if(p.thorns.length>=2)throw Error('Thorns stack limit');p.thorns.push(1+m);}
    else if(x===77){
      this.ruling('frenzy-count','Preview counts Frenzy itself toward its raised spell limit; the card does not explicitly say otherwise.');
      p.frenzy=true;
    }
    else if(x===85){
      this.supply();const look=this.drawPile.splice(0,6);const top=this.best(p,look);
      if(top){look.splice(look.indexOf(top),1);p.hand.push(top);}this.drawPile.push(...look);
    }
    else if(x===91){
      if(!target)throw Error('Target required');
      for(let i=0;i<1+m;i++){
        const a=this.worst(p,p.hand),b=this.best(p,target.hand);if(!a||!b||this.value(b,p)<=this.value(a,p))break;
        p.hand.splice(p.hand.indexOf(a),1,b);target.hand.splice(target.hand.indexOf(b),1,a);
      }
    }
    else if(x===121){if(!target)throw Error('Target required');target.frost=3+m;}
    else if(x===129){if(p.armour.length>=2)throw Error('Ice Armour stack limit');p.armour.push(1+m);}
    else if(x===151)p.stone+=2+m;
    else if(x===159)for(const q of this.others(p)){this.mana(q,-2-m);q.manaLocked=true;}
    else if(x===175){if(!target)throw Error('Target required');p.petrify=target.seat;}
    else if(x===181)this.refillHand(p);
    else if(x===189){
      if(!target)throw Error('Target required');const b=this.best(p,target.hand);
      if(b){target.hand.splice(target.hand.indexOf(b),1);if(m&&this.value(b,p)<2.5){this.discard.push(b);this.draw(p,1);}else p.hand.push(b);}
    }
    else if(x===197){
      if(!target)throw Error('Target required');
      const forcedCard=this.best(p,target.hand.filter(y=>[...SINGLE,91,121,175,189,197,211].includes(y.page)&&this.afford(target,y,true)));
      if(forcedCard){
        const victim=SINGLE.has(forcedCard.page)?(!target.spellShield?target:this.target(target)):this.target(target,false)??target;
        if(victim)this.spell(target,forcedCard,victim,true,depth+1);
        else this.log('provoke-no-legal-target',{actor:p.seat,caster:target.seat,card:forcedCard.page});
      }
    }
    else if(x===211)this.heals(target??p,2+m);
    else throw Error('Unhandled spell '+x);
    this.fillAll();
  }
  item(p:Player,c:Card){
    const x=c.page;
    if(ACTIVATED.has(x)){this.use(p,c,'items');this.played(x,'item-equipped');this.fill(p);return;}
    if(x===241||x===247||x===263){
      this.use(p,c);this.played(x,'item');
      if(x===247)this.mana(p,3);else this.heals(p,x===241?3:1);
      this.fill(p);return;
    }
    if(x===257){
      const q=this.others(p).find(y=>y.items.length);
      if(q){const taken=this.best(p,q.items)!;q.items.splice(q.items.indexOf(taken),1);p.items.push(taken);}
      this.use(p,c);this.played(x,'item');this.fill(p);return;
    }
    throw Error('Item requires its own attack/defense window');
  }
  eventDamage(p:Player,n:number,name:string,floor=0){
    if(p.revive)return;
    const lucky=p.items.find(c=>c.page===277);
    if(lucky){p.items.splice(p.items.indexOf(lucky),1);this.discard.push(lucky);this.played(277,'event-response');this.log('ignored-event',{seat:p.seat,name});return;}
    this.damage(p,n,null,'event',floor);
  }
  potato(p:Player){
    const c=p.hand.find(x=>x.page===263);if(!c)return false;
    this.use(p,c);this.played(263,'event-response');this.fill(p);return true;
  }
  event(card:Card,p:Player,depth=0){
    if(depth>8)throw Error('Nested event cutoff');
    const x=card.page,alive=this.players.filter(q=>!q.revive);
    const named=cardAt(x)?.name??String(x);
    this.eventResolving.push(card);this.played(x,'event');this.lastAction=x;
    const keep=(owner:number|null=null,expireRound?:number)=>this.activeEvents.push({card,owner,expireRound});
    if(x===289){
      // All selections happen before any new card enters a hand.
      const chosen=alive.map(q=>({q,cards:q.hand.slice().sort((a,b)=>this.value(a,q)-this.value(b,q)).slice(0,2)}));
      for(const {q,cards} of chosen)q.hand=q.hand.filter(z=>!cards.includes(z));
      chosen.forEach(({cards},i)=>chosen[(i+1)%chosen.length]!.q.hand.push(...cards));
    }
    else if(x===291){keep(p.seat);this.log('social-accent-required',{seat:p.seat});}
    else if(x===293)for(const q of this.players)this.discard.push(...q.items.splice(0));
    else if(x===295){
      const participants=alive.filter(q=>!this.potato(q));
      if(participants.length){const q=this.high(participants,'banshee',true);
       const avoid=q.items.find(c=>c.page===277);this.eventDamage(q,3,named,1);if(!avoid)q.skip=true;}
    }
    else if(x===297){
      for(const q of this.players){this.discard.push(...q.hand.splice(0));this.discard.push(...q.items.splice(0));}
      this.clearEvents();this.drawPile=this.shuffle(this.drawPile.concat(this.discard.splice(0)));
      for(let i=0;i<this.handMax();i++)for(const q of alive)this.draw(q,1);
    }
    else if(x===299)this.search(p,this.discard,()=>true,2);
    else if(x===301){keep();for(const q of alive)this.draw(q,1);}
    else if(x===303){keep(p.seat,this.round+1);p.dragonRound=this.round+1;}
    else if(x===305){keep(p.seat);p.curse=3;}
    else if(x===307||x===335){
      let pile=this.shuffle(alive.flatMap(q=>q.hand.splice(0)));
      if(x===335){
        const min=Math.min(...alive.map(q=>q.gems));
        const tied=alive.filter(q=>q.gems===min);
        if(tied.length>1)this.ruling('phoenix-lowest-tie','No tie procedure is printed. Preview uses an opposed d20 tiebreak.');
        const q=this.high(tied,'phoenix');
        for(let i=0;i<this.handMax();i++){const top=this.best(q,pile);if(top){pile.splice(pile.indexOf(top),1);q.hand.push(top);}}
        pile=this.shuffle(pile);
      }
      for(let i=0;i<this.handMax();i++)for(const q of alive)if(q.hand.length<=i&&pile.length)q.hand.push(pile.shift()!);
      for(const q of alive)while(pile.length&&q.hand.length<this.handMax())q.hand.push(pile.shift()!);
      this.drawPile.push(...pile);
    }
    else if(x===309)this.search(p,this.drawPile,c=>c.page<241,1);
    else if(x===311){keep(null,this.round+1);this.log('social-spell-sound-required');}
    else if(x===313){
      this.ruling('hands-up-reaction-time','The physical last person to raise their hands cannot be inferred. Preview selects a seeded participant.');
      const q=alive[Math.floor(this.rng()*alive.length)];if(q){q.mana=10;q.recharge=false;}
    }
    else if(x===315)for(const q of alive){q.mana=10;q.recharge=false;}
    else if(x===317){
      for(const q of alive){const c=this.worst(q,q.hand);if(c)this.use(q,c);this.draw(q,1);}
    }
    else if(x===319)keep();
    else if(x===321)for(const q of alive){if(this.roll('explosion',q)<8)this.eventDamage(q,2,named);}
    else if(x===323){
      const next=this.eventPile.find(c=>[339,315,293,289,301].includes(c.page))??this.eventPile[0];
      if(next){this.eventPile.splice(this.eventPile.indexOf(next),1);this.event(next,p,depth+1);}
    }
    else if(x===325){
      const els=this.players.map(q=>q.element);
      for(const q of this.players)q.element=els[(q.seat-1+els.length)%els.length]!;
    }
    else if(x===327){const sire=this.high(alive,'yes-sire');keep(sire.seat);this.log('social-address-sire',{seat:sire.seat});}
    else if(x===329){
      const chosen=this.best(p,this.drawPile.filter(c=>c.page>=241&&!REACTION.has(c.page)&&c.page!==269));
      if(chosen){this.drawPile.splice(this.drawPile.indexOf(chosen),1);p.hand.push(chosen);this.item(p,chosen);}
    }
    else if(x===331){const hp=p.hp;p.hp=p.mana;p.mana=hp;if(p.hp===0){p.hp=hp;this.damage(p,hp,null,'event');}}
    else if(x===333||x===337){
      let fighters=alive.filter(q=>!this.potato(q));
      fighters=fighters.slice().sort((a,b)=>(a.seat-p.seat+this.players.length)%this.players.length-(b.seat-p.seat+this.players.length)%this.players.length);
      let remaining=x===333?fighters.length*10:fighters.length;
      for(let cycle=0;remaining>0&&fighters.length&&cycle<200;cycle++){
        for(const q of fighters){
          const r=this.roll(x===333?'monster':'zombies',q);
          if(x===333)remaining-=r;else if(r>=8)remaining--;else for(const v of fighters)this.eventDamage(v,1,named);
          if(remaining<=0)break;
        }
        if(remaining>0&&x===333)for(const v of fighters)this.eventDamage(v,1,named);
        fighters=fighters.filter(v=>!v.revive);
      }
      if(remaining>0)this.ruling('event-battle-exhausted','Preview ends a battle if no eligible player survives or the safety cap is hit.');
      if(x===333&&remaining<=0)for(const q of alive)if(!q.revive){q.mana=10;q.recharge=false;}
    }
    else if(x===339)for(const q of alive)this.heals(q,2);
    else throw Error('Unhandled event '+x);
    this.eventResolving.splice(this.eventResolving.indexOf(card),1);
    if(!this.activeEvents.some(e=>e.card.id===card.id))this.eventDiscard.push(card);
    this.fillAll();
  }
  addressSire(p:Player,sire:number,correct:boolean){
    if(!this.activeFor(this.players[sire]!,327))throw Error('No matching active Sire');
    this.log(correct?'sire-addressed':'sire-penalty',{player:p.seat,sire});if(!correct)this.mana(p,-1);
  }
  startTurn(p:Player) {
    p.spellShield=false;p.manaLocked=false;p.frost=0;p.stone=0;p.armour=[];p.thorns=[];p.curse=0;p.spellCount=0;p.frenzy=false;p.pendantUsed=false;
    for(const e of this.activeEvents.filter(e=>e.owner===p.seat&&e.card.page===305))this.expire(e.card.id);
    for(const q of this.players)if(q.acidBy===p.seat){q.acidBy=null;q.acid=0;}
    if(p.recharge){this.mana(p,10);p.recharge=false;}
  }
  takeTurn(p:Player){
    this.startTurn(p);
    if(p.revive){
      if(this.round<p.reviveAt){this.log('waiting-for-revival',{seat:p.seat});return;}
      this.ruling('revival-timing','Wizard references say on death; the book says rejoin next round. Preview restores HP and applies the ability on the first turn in the next round.');
      this.revive(p);if(this.winner!==null)return;
    }
    if(p.skip){p.skip=false;this.log('skip',{seat:p.seat});return;}
    const sire=this.activeEvents.find(e=>e.card.page===327);
    if(sire?.owner!==null&&sire?.owner!==undefined&&sire.owner!==p.seat)this.addressSire(p,sire.owner,true);
    const puzzle=this.activeEvents.find(e=>e.card.page===319);
    if(puzzle&&this.roll('puzzle',p)===20){
      this.heals(p,2);for(const q of this.others(p))p.items.push(...q.items.splice(0));this.expire(puzzle.card.id);
    }
    const canCast=()=>p.hand.filter(c=>c.page<241&&!REACTION.has(c.page)&&this.afford(p,c)&&
      (!(SINGLE.has(c.page)||GROUP.has(c.page))||this.target(p))&&
      !(c.page===69&&p.thorns.length>=2)&&!(c.page===129&&p.armour.length>=2)&&
      !(c.page===77&&p.frenzy)&&!(c.page===47&&p.amplify)&&!(c.page===25&&p.rage)&&
      !([91,121,175,189,197].includes(c.page)&&!this.target(p,false)));
    if(!canCast().length&&p.hand.length>=2){
      const a=this.worst(p,p.hand)!;this.use(p,a);const b=this.worst(p,p.hand)!;this.use(p,b);this.draw(p,2);this.log('redraw',{seat:p.seat,cards:[a.page,b.page]});
    }
    if(count(p,279)){const target=this.target(p,false);if(target)this.log('spyglass',{seat:p.seat,target:target.seat,hand:target.hand.map(c=>c.page)});}
    // Bot intents are kept separate from whether a card is legal.
    const usedItems=new Set<number>();
    for(let i=0;i<12&&this.winner===null;i++){
      const c=p.hand.find(c=>c.page>=241&&!usedItems.has(c.id)&&
        (ACTIVATED.has(c.page)||(c.page===247&&p.mana<=7)||([241,263].includes(c.page)&&p.hp<=7)||(c.page===257&&this.others(p).some(q=>q.items.length))));
      if(!c)break;usedItems.add(c.id);this.item(p,c);
    }
    for(let i=0;i<4&&!p.recharge&&!p.revive&&this.winner===null;i++){
      if(p.spellCount>=(p.frenzy?(this.printed(p,77)?4:3):2))break;
      const choices=canCast(),target=this.target(p),nonAttackTarget=this.target(p,false);
      const score=(c:Card)=>{
        if(c.page===47&&target&&choices.some(y=>SINGLE.has(y.page)))return 9;
        if(c.page===77&&p.hp>2&&choices.filter(y=>y.page!==77).length>=2)return 8;
        if(c.page===25&&target&&!p.rage)return 7;
        if(c.page===129||c.page===151||c.page===69)return p.hp<=5?6:2;
        if(c.page===211&&p.hp>=9)return 1;
        if(c.page===61)return p.hp<9||p.mana<=7?8:1;
        if(GROUP.has(c.page))return this.others(p).length>1?4:1;
        if(SUPPORT.has(c.page)&&c.page!==211)return this.value(c,p)-0.5;
        return this.value(c,p);
      };
      const list=choices.sort((a,b)=>score(b)-score(a)||a.page-b.page||a.id-b.id);
      const c=p.seat%4===3&&list.length?list[Math.floor(this.rng()*list.length)]:list[0];
      if(!c)break;
      this.spell(p,c,c.page===211?p:SINGLE.has(c.page)?target:nonAttackTarget);
    }
    if(count(p,281)&&!p.revive&&!p.recharge&&this.winner===null){
      const q=this.target(p);if(q&&this.roll('companion',p)>=5){
        this.ruling('companion-damage','Companion says a roll of 5+ makes an attack but does not state damage. Preview uses one HP and a standard defense roll.');
        this.attack(p,q,281,1,{spell:false});
      }
    }
  }
  endRound(){
    for(const e of [...this.activeEvents])if(e.expireRound!==undefined&&e.expireRound<=this.round)this.expire(e.card.id);
    const alive=this.players.filter(p=>!p.revive);
    if(alive.length){
      const min=Math.min(...alive.map(p=>p.hp));const target=this.high(alive.filter(p=>p.hp===min),'event-tiebreak');
      if(!this.eventPile.length&&this.eventDiscard.length){
        this.ruling('events-reshuffle','The Event pile is empty. Preview reshuffles its discard.');
        this.eventPile=this.shuffle(this.eventDiscard.splice(0));
      }
      const card=this.eventPile.shift();if(card)this.event(card,target);
    }
    this.round++;this.phaseSeats.clear();
  }
  check(){
    const cards=[...this.drawPile,...this.eventPile,...this.discard,...this.eventDiscard,...this.eventResolving,
      ...this.activeEvents.map(e=>e.card),...this.players.flatMap(p=>[...p.hand,...p.items])];
    if(cards.length!==this.all.length||new Set(cards.map(c=>c.id)).size!==this.all.length)throw Error('Card conservation violated');
    for(const p of this.players)if(p.hp<0||p.hp>10||p.mana<0||p.mana>10||p.gems<0||p.revive!==(p.hp===0))throw Error('Illegal HP, mana, or knockout state at seat '+p.seat);
  }
  snapshot(){return this.players.map(p=>({seat:p.seat,element:p.element,hp:p.hp,mana:p.mana,gems:p.gems,down:p.revive,hand:p.hand.map(c=>c.page),items:p.items.map(c=>c.page)}));}
  run(){
    let status:'win'|'turn-limit'|'stalled'|'unresolved'|'invariant-failure'='turn-limit',detail:string|null=null;
    for(let i=1;i<=this.options.maxTurns;i++){
      this.turn=i;this.lastAction=null;const p=this.players[this.active]!;
      const before=this.players.map(x=>[x.hp,x.gems,x.revive]).join(';');
      try{
        this.log('turn',{seat:p.seat});this.takeTurn(p);this.fillAll();this.check();
        if(this.winner!==null){status='win';break;}
        this.phaseSeats.add(p.seat);if(this.phaseSeats.size===this.players.length){this.endRound();this.check();}
        if(this.winner!==null){status='win';break;}
        const after=this.players.map(x=>[x.hp,x.gems,x.revive]).join(';');
        this.idle=after===before?this.idle+1:0;
        if(this.idle>=50){status='stalled';detail='50 consecutive turns without HP, knockout or gem changes';break;}
        this.active=(this.active+this.direction+this.players.length)%this.players.length;
      }catch(e){
        status=e instanceof NeedsRuling?'unresolved':'invariant-failure';detail=e instanceof Error?e.message:String(e);break;
      }
    }
    return {engine:ENGINE,edition:PRINT_EDITION,options:this.options,status,detail,turns:this.turn,rounds:this.round,winner:this.winner,coverage:this.coverage,
      assumptions:this.assumptions,ordered:this.ordered,final:this.snapshot(),chatbotEligible:false as const,...(this.withTrace?{trace:this.trace}:{})};
  }
}
export const runRetailMatch=(options:Options,trace=false)=>new RetailMatch(options,trace).run();
