import {CATALOG,ICON_LEGEND} from './retail-cards.ts';
import type {CatalogCard,Icon} from './retail-cards.ts';
import {SIGIL_REFERENCE_PDF_PAGES} from './card-sigils.ts';

type Cue='response-window'|'roll-order'|'damage-vs-defense'|'duration-and-stack'|'hand-transfer'|'special-d20'|'special-override';
type Candidate={key:string;first:number;second:number;firstName:string;secondName:string;cues:Cue[]};
const knows=(c:CatalogCard,t:Icon)=>c.sigils.includes(t);
const either=(a:CatalogCard,b:CatalogCard,x:Icon,y:Icon)=>(knows(a,x)&&knows(b,y))||(knows(b,x)&&knows(a,y));

export function sigilCandidates():Candidate[]{
  const result:Candidate[]=[];
  for(const a of CATALOG)for(const b of CATALOG){
    if(a.page===b.page&&a.copies<2)continue;
    const cues:Cue[]=[];
    if(either(a,b,'attack','counter'))cues.push('response-window');
    if(either(a,b,'attackRoll','defenseRoll')||either(a,b,'reroll','attackRoll')||either(a,b,'reroll','defenseRoll'))cues.push('roll-order');
    if(either(a,b,'attack','defense')||either(a,b,'attack','healing'))cues.push('damage-vs-defense');
    if(either(a,b,'duration','stackable')&&(a.kind===b.kind||either(a,b,'defense','attack')))cues.push('duration-and-stack');
    if(knows(a,'hand')&&knows(b,'hand'))cues.push('hand-transfer');
    if(either(a,b,'specialD20','counter')||either(a,b,'specialD20','attackRoll')||either(a,b,'specialD20','defenseRoll'))cues.push('special-d20');
    if(either(a,b,'specialSpell','counter')||either(a,b,'specialSpell','stackable'))cues.push('special-override');
    if(cues.length)result.push({key:a.page+'>'+b.page,first:a.page,second:b.page,firstName:a.name,secondName:b.name,cues});
  }
  return result.sort((a,b)=>b.cues.length-a.cues.length||a.first-b.first||a.second-b.second);
}

export function sigilIndex(){
  const counts=Object.fromEntries(Object.keys(ICON_LEGEND).map(t=>[t,CATALOG.filter(c=>knows(c,t as Icon)).length]));
  return {
    referencePdfPages:SIGIL_REFERENCE_PDF_PAGES,
    cardDesigns:CATALOG.length,
    physicalCards:CATALOG.reduce((n,c)=>n+c.copies,0),
    counts,
    noPrintedSigils:CATALOG.filter(c=>c.sigils.length===0).map(c=>c.name),
    cards:CATALOG,
    meaning:'Printed quick-reference marks only. Use the written card for exact timing, legality and effect.',
  };
}

export function summarizeSigilCoverage(ordered:Record<string,number>){
  const plan=sigilCandidates();
  const observed=plan.filter(c=>(ordered[c.key]??0)>0);
  return {
    candidateOrders:plan.length,
    observedAdjacentOrders:observed.length,
    notObservedAdjacentOrders:plan.length-observed.length,
    firstUnobserved:plan.filter(c=>!(ordered[c.key]>0)).slice(0,12),
    note:'Sigils prioritize tests. Adjacency is not evidence that a combo was legal, resolved, or independently verified. Reverse orders can be useful rejection tests.',
  };
}
