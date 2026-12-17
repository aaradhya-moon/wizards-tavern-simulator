import { compareRolls, VERSION } from './rules.ts';
export const MATCH_VERSION='fixture-match-v1';
export const FIXTURE_ONLY='synthetic fixtures, not the printed Wizards Tavern deck';
export type Policy='aggressive'|'economy'|'random'|'passive';
export type MatchOptions={seed:number; players:number; maxTurns:number; policies?:Policy[]; stallTurns?:number};
type Card={id:number; kind:'attack'|'item'|'counter'|'event'; power:number; cost:number};
type Wizard={seat:number; hp:number; mana:number; gems:number; hand:Card[]; pendingRevival:boolean; attackBonus:number; policy:Policy};
type Trace={turn:number; move:string; data:Record<string,unknown>};
type Finding={code:string; turn:number; detail:string};
const POLICIES:Policy[]=['aggressive','economy','random','passive'];
function count(label:string,v:number,min:number,max:number) {
  if(!Number.isSafeInteger(v)||v<min||v>max)throw new Error(label+' must be an integer from '+min+' to '+max);
}
function random(seed:number) {
  let state=seed>>>0;
  return () => {
    state=(state+0x6D2B79F5)>>>0;
    let t=state;
    t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
export function runMatch(input:MatchOptions, includeTrace=false) {
  if(!input||typeof input!=='object')throw new Error('Match options required');
  count('Seed',input.seed,0,0xFFFFFFFF);count('Players',input.players,2,8); count('Max turns',input.maxTurns,1,10000);
  const stallTurns=input.stallTurns??30;count('Stall turns',stallTurns,1,10000);
  const policies=input.policies??Array.from({length:input.players},(_,i):Policy=>i%2?'economy':'aggressive');
  if(!Array.isArray(policies)||policies.length!==input.players||policies.some(p=>!POLICIES.includes(p)))throw new Error('Supply one valid bot policy per player');
  const options={seed:input.seed,players:input.players,maxTurns:input.maxTurns,stallTurns,policies:[...policies]};
  const rng=random(options.seed),roll=()=>1+Math.floor(rng()*20);
  const shuffled=<T>(items:T[])=>{const a=[...items];for(let j=a.length-1;j>0;j--){const k=Math.floor(rng()*(j+1));[a[j],a[k]]=[a[k]!,a[j]!]}return a;};
  // All effects below are deliberately synthetic. The sandbox is never an official case source.
  const stock:Card[]=Array.from({length:96},(_,i)=>{
    if(i%8===0)return{id:i,kind:'item',power:2,cost:0};
    if(i%8===1)return{id:i,kind:'counter',power:3,cost:1};
    return{id:i,kind:'attack',power:2+(i%4),cost:1+(i%3)};
  });
  const eventStock:Card[]=Array.from({length:12},(_,i)=>({id:96+i,kind:'event',power:1+(i%3),cost:0}));
  let deck=shuffled(stock),events=shuffled(eventStock),discard:Card[]=[],eventDiscard:Card[]=[];
  const wizards:Wizard[]=policies.map((policy,seat)=>({seat,hp:10,mana:10,gems:0,hand:[],pendingRevival:false,attackBonus:0,policy}));
  const initialPool=4*options.players+1; // fixture supply, not retail component count
  let pool=initialPool,turn=0,round=1,cursor=0,winner:number|null=null,idle=0;
  let lastPoolAward=0, transfersSincePool=0;
  let outcome:'stall'|'turn-limit'|'invalid-state'='turn-limit';
  const trace:Trace[]=[],findings:Finding[]=[],coverage:Record<string,number>={};
  const log=(move:string,data:Trace['data']={})=>{coverage[move]=(coverage[move]??0)+1;if(includeTrace)trace.push({turn,move,data});};
  const flag=(code:string,detail:string)=>findings.push({code,turn,detail});
  const snapshot=()=>({pool,deck:deck.length,discard:discard.length,events:events.length,eventDiscard:eventDiscard.length,wizards:wizards.map(w=>({...w,hand:w.hand.map(c=>c.id)}))});
  function draw(w:Wizard,n:number){
    for(let i=0;i<n;i++){
      if(!deck.length && discard.length){deck=shuffled(discard);discard=[];log('shuffle');}
      const c=deck.pop();if(!c)return;
      w.hand.push(c);log('draw',{seat:w.seat,card:c.id});
    }
  }
  function take(w:Wizard,c:Card){
    const index=w.hand.findIndex(x=>x.id===c.id);
    if(index<0)throw new Error('Tried to play a card not in hand');
    w.hand.splice(index,1);discard.push(c);draw(w,1);
  }
  function selectHighest(seats:number[],purpose:string) {
    let contenders=seats; 
    for(let attempts=0;contenders.length>1&&attempts<128;attempts++){
      const rolls=contenders.map(seat=>({seat,roll:roll()}));
      log(purpose,{rolls});const best=Math.max(...rolls.map(x=>x.roll));
      contenders=rolls.filter(x=>x.roll===best).map(x=>x.seat);
    }
    if(contenders.length!==1) throw new Error('Tiebreak exceeded safety limit');
    return contenders[0]!;
  }
  const opener=selectHighest(wizards.map(w=>w.seat),'initiative');
  const order=Array.from({length:wizards.length},(_,i)=>(opener+i)%wizards.length);
  for(const w of wizards)draw(w,4);
  log('setup',{order,start:snapshot()});
  function check(){
    const ids=[...deck,...discard,...wizards.flatMap(w=>w.hand)].map(x=>x.id);
    if(ids.length!==stock.length || new Set(ids).size!==stock.length)throw new Error('Card conservation failed');
    const es=[...events,...eventDiscard].map(x=>x.id);
    if(es.length!==eventStock.length||new Set(es).size!==eventStock.length)throw new Error('Event card conservation failed');
    if(pool+wizards.reduce((n,w)=>n+w.gems,0)!==initialPool || pool<0)throw new Error('Gem conservation failed');
    if(wizards.some(w=>w.hp<0||w.hp>10||w.mana<0||w.mana>10||w.gems<0||w.gems>5||w.hand.length!==(w.pendingRevival?0:4)||((w.hp===0)!==w.pendingRevival)))throw new Error('Wizard state or hand size out of bounds');
  }
  function event(){
    const min=Math.min(...wizards.map(w=>w.hp));
    const seat=selectHighest(wizards.filter(w=>w.hp===min).map(w=>w.seat),'event-tiebreak');
    if(!events.length){events=shuffled(eventDiscard);eventDiscard=[];log('event-shuffle');}
    const e=events.pop()!;
    const w=wizards[seat]!;
    // Keep pending revivals valid. Fixture event has no effect on a downed target.
    if(!w.pendingRevival)w.hp=Math.min(10,w.hp+e.power);
    eventDiscard.push(e);log('round-event',{seat,card:e.id,amount:e.power,round});
    round++;
  }
  function revival(w:Wizard){
    w.pendingRevival=false;w.hp=10;
    // Synthetic decks do not encode element-specific revival bonuses.
    draw(w,4);log('revival',{seat:w.seat});
  }
  function takeTurn(w:Wizard):number{
    log('turn-start',{seat:w.seat,round});
    if(w.pendingRevival){revival(w);return 0;}
    if(w.mana===0){w.mana=10;log('mana-reset',{seat:w.seat});}
    if(w.policy==='passive'){log('pass',{seat:w.seat});return 0;}
    const canAttack=()=>w.hand.filter(c=>c.kind==='attack'&&c.cost<=w.mana);
    if(!canAttack().length){
      const redraw=w.hand.filter(c=>c.kind!=='attack'||c.cost>w.mana).slice(0,2);
      if(redraw.length===2){for(const c of redraw){w.hand.splice(w.hand.indexOf(c),1);discard.push(c);}draw(w,2);log('redraw',{seat:w.seat,ids:redraw.map(c=>c.id)});}
    }
    let damage=0;
    const item=w.hand.find(c=>c.kind==='item');
    if(item){take(w,item);w.attackBonus+=item.power;log('fixture-item',{seat:w.seat,card:item.id});}
    for(let i=0;i<2&&!winnerIsSet();i++){
      const available=canAttack(),targets=wizards.filter(p=>p.seat!==w.seat&&!p.pendingRevival);
      if(!available.length||!targets.length)break;
      const ranked=available.slice().sort((a,b)=>w.policy==='economy'?a.cost-b.cost||b.power-a.power:b.power-a.power||a.cost-b.cost);
      const c=w.policy==='random'?ranked[Math.floor(rng()*ranked.length)]!:ranked[0]!;
      const t=w.policy==='random'?targets[Math.floor(rng()*targets.length)]!:targets.slice().sort((a,b)=>(w.policy==='economy'?Number(a.gems>0)-Number(b.gems>0):0)||a.hp-b.hp||b.gems-a.gems||a.seat-b.seat)[0]!;
      const a=roll(),d=roll(),bonus=w.attackBonus;
      w.attackBonus=0;w.mana-=c.cost;take(w,c);
      let defenseBonus=0;
      const counter=t.hand.find(x=>x.kind==='counter'&&x.cost<=t.mana);
      if(counter&&t.policy!=='passive'&&a+bonus>d&&a+bonus<=d+counter.power){
        t.mana-=counter.cost;take(t,counter);defenseBonus=counter.power;
        log('fixture-counter',{seat:t.seat,card:counter.id,against:c.id});
      }
      const r=compareRolls(a,d,bonus,defenseBonus);
      log(r.hit?'hit':r.attackTotal===r.defenseTotal?'block-tie':'block',{seat:w.seat,target:t.seat,card:c.id,spell:i+1,a,d,bonus,defenseBonus,...r});
      if(bonus)log('fixture-combo',{seat:w.seat,card:c.id});
      if(r.hit){
        damage+=Math.min(c.power,t.hp);t.hp=Math.max(0,t.hp-c.power);
        if(t.hp===0){
          const source=t.gems>0?'defender':'pool';
          if(t.gems>0){t.gems--;transfersSincePool++;}else {pool--;lastPoolAward=turn;transfersSincePool=0;}
          w.gems++; t.pendingRevival=true;
          discard.push(...t.hand);t.hand=[];
          log('knockout',{seat:w.seat,target:t.seat,source,gems:w.gems});
          if(w.gems===5){winner=w.seat;log('win',{seat:w.seat});}
        }
      }
      // Fixture-only ordering; exact-last-mana timing needs a ruling for the retail deck.
      if(w.mana===0){log('fixture-mana-exhausted',{seat:w.seat});break;}
    }
    w.attackBonus=0;
    return damage;
  }
  function winnerIsSet(){return winner!==null;}
  for(turn=1;turn<=options.maxTurns;turn++){
    try{
      const w=wizards[order[cursor]!]!;
      const progress=takeTurn(w);
      idle=progress?0:idle+1;
      check();log('turn-end',{seat:w.seat,snapshot:snapshot()});
      if(winnerIsSet())break;
      if(idle>=stallTurns){outcome='stall'; flag('no-damage-window',idle+' consecutive turns without damage');break;}
      cursor=(cursor+1)%order.length;if(cursor===0){event();check();}
    }catch(e){
      outcome='invalid-state';flag('invariant-failed',e instanceof Error?e.message:String(e));break;
    }
  }
  if(winner===null&&outcome==='turn-limit'){
    turn=options.maxTurns;
    flag('turn-limit','No winner within the configured turn limit');
    if(transfersSincePool>=5 && turn-lastPoolAward>=stallTurns)flag('gem-recycling',transfersSincePool+' consecutive gem transfers without a new gem from the center');
  }
  return {engine:MATCH_VERSION,rules:VERSION,dataset:FIXTURE_ONLY,chatbotEligible:false as const,options,
    outcome:winner!==null?'completed' as const:outcome,turns:Math.min(turn,options.maxTurns),winner,opener,findings,coverage,final:snapshot(),...(includeTrace?{trace}:{})};
}
export type MatchResult=ReturnType<typeof runMatch>;
