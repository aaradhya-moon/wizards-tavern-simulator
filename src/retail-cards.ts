/** December 10 print PDF. Odd pages 1–339 are deck fronts; 341–356 are wizard references. */
export const PRINT_EDITION = 'wizards-tavern-2026-12-10-cards';
export const ICON_LEGEND = {
  defense:'Blocks, mitigates, or redirects an attack',
  counter:'Response to an action or attack',
  attack:'Offensive action',
  defenseRoll:'Defense roll modifier or relevant roll',
  attackRoll:'Attack roll modifier or relevant roll',
  onePlayer:'One other player directly affected',
  multiplePlayers:'More than one player directly affected',
  hand:'Hand, draw, discard, or card selection effect',
  reroll:'Additional roll or reroll',
  duration:'Effect can remain active',
  specialD20:'A d20 check outside the standard opposed roll',
  healing:'HP recovery',
  boost:'Increases an effect',
  stackable:'Compatible effects can coexist or accumulate',
  specialSpell:'A special gameplay rule',
} as const;
export type Icon = keyof typeof ICON_LEGEND;
export type Kind='spell'|'item'|'event';
export type CatalogCard={name:string;page:number;copies:number;kind:Kind};
const GROUPS:readonly [number,number,string][]=[
  [1,4,'Fireball'],[9,4,'Flamethrower'],[17,4,'Flame Strike'],[25,3,'Rage'],
  [31,4,'Lightning'],[39,4,'Thunderstorm'],[47,4,'Amplify'],[55,3,'Overload'],
  [61,4,'Rejuvenate'],[69,4,'Thorns'],[77,4,'Frenzy'],[85,3,'Sixth Sense'],
  [91,4,'Gust'],[99,4,'Tornado'],[107,4,'Swirl'],[115,3,'Wind Blade'],
  [121,4,'Frostbite'],[129,4,'Ice Armour'],[137,4,'Freezing Ray'],[145,3,'Hailstorm'],
  [151,4,'Stone Form'],[159,4,'Tremor'],[167,4,'Earth Slam'],[175,3,'Petrify'],
  [181,4,'Metamorphosis'],[189,4,'Telepathy'],[197,4,'Provoke'],[205,3,'Acid Splash'],
  [211,4,'Healing Light'],[219,4,'Divine Shield'],[227,4,'Sunbeam'],[235,3,'Absorb'],
  [241,3,'Healing Potion'],[247,3,'Mana Potion'],[253,1,'Dragon Tooth'],[255,1,"Sorcerer's Pendant"],
  [257,1,'Silver Dagger'],[259,2,'Force Field'],[263,1,'Potato'],[265,1,'Staff of Might'],
  [267,1,'Defense Potion'],[269,1,'Attack Potion'],[271,2,'Wand of Magic'],[275,1,'Invisibility Cloak'],
  [277,1,'Lucky Charm'],[279,1,'Spyglass'],[281,1,'Companion'],[283,1,'Prismatic Sphere'],
  [285,1,'Dark Crystal'],[287,1,'Dual Blades'],[289,1,'Rogue Wave'],[291,1,'Accentuate'],
  [293,1,'Bandits!'],[295,1,'Banshee'],[297,1,'Black Hole'],[299,1,'Necromancy'],
  [301,1,'Enlightenment'],[303,1,'Dragon Born'],[305,1,'Curse You!'],[307,1,'Mass Confusion'],
  [309,1,'Knowledge Is Power'],[311,1,'Jesters'],[313,1,'Hands Up'],[315,1,'Hammer Time'],
  [317,1,'Gremlin'],[319,1,'Geometric Puzzle'],[321,1,'Explosion'],[323,1,'Predict the Future'],
  [325,1,'Power Exchange'],[327,1,'Yes Sire!'],[329,1,'Treasure Hunter'],[331,1,'Transmute'],
  [333,1,'Slay the Monster'],[335,1,'Phoenix'],[337,1,'Zombies!'],[339,1,'Restoration'],
];
export const CATALOG:readonly CatalogCard[]=GROUPS.map(([page,copies,name])=>({page,copies,name,kind:page<241?'spell':page<289?'item':'event'}));
export type Element='Fire'|'Lightning'|'Nature'|'Wind'|'Ice'|'Earth'|'Dark'|'Light';
type Effect='attack'|'amplify'|'rage'|'rejuvenate'|'heal-spell'|'ice-armour'|'stone-form'|'block'|'swirl'|'heal-item'|'mana-item'|'attack-damage-item'|'attack-roll-item'|'restore-event'|'curse-event';
export type Spec={effect:Effect;mana:number;amount:number;bonus?:number;element?:Element;elementMana?:number;icons:readonly Icon[]};
const attack=(mana:number,amount:number,element:Element):Spec=>({effect:'attack',mana,amount,bonus:1,element,icons:['onePlayer','attack']});
/** Only these cards have a visually verified icon set and executable effect in the scenario runner. */
export const SPECS:Readonly<Record<number,Spec>>={
  1:attack(1,1,'Fire'),17:attack(2,2,'Fire'),
  25:{effect:'rage',mana:3,elementMana:2,amount:4,bonus:1,element:'Fire',icons:['duration','boost','attackRoll']},
  31:{...attack(1,1,'Lightning'),icons:['attack','onePlayer']},
  47:{effect:'amplify',mana:2,amount:1,bonus:1,element:'Lightning',icons:['boost','attack']},
  55:attack(3,3,'Lightning'),
  61:{effect:'rejuvenate',mana:0,amount:2,bonus:1,element:'Nature',icons:['healing']},
  107:{effect:'swirl',mana:2,amount:0,icons:['defenseRoll','counter','defense']},
  129:{effect:'ice-armour',mana:2,amount:1,bonus:1,element:'Ice',icons:['duration','stackable','defense']},
  151:{effect:'stone-form',mana:1,amount:2,bonus:1,element:'Earth',icons:['duration','stackable','boost','defenseRoll']},
  167:attack(2,2,'Earth'),
  211:{effect:'heal-spell',mana:1,amount:2,bonus:1,element:'Light',icons:['healing','onePlayer']},
  219:{effect:'block',mana:2,amount:0,icons:['counter','defense']},
  227:attack(2,2,'Light'),
  241:{effect:'heal-item',mana:0,amount:3,icons:['healing']},
  247:{effect:'mana-item',mana:0,amount:3,icons:[]},
  259:{effect:'block',mana:0,amount:0,icons:['counter','defense']},
  265:{effect:'attack-damage-item',mana:0,amount:2,icons:['duration','stackable','boost','attack']},
  271:{effect:'attack-roll-item',mana:0,amount:2,icons:['duration','stackable','boost','attackRoll']},
  305:{effect:'curse-event',mana:0,amount:3,icons:['duration','defenseRoll']},
  339:{effect:'restore-event',mana:0,amount:2,icons:['healing','multiplePlayers']},
};
export const cardAt=(page:number)=>CATALOG.find(c=>c.page===page);
export function coverage(){
  const playable=CATALOG.filter(c=>SPECS[c.page]);
  return {edition:PRINT_EDITION,distinctCards:CATALOG.length,physicalCards:CATALOG.reduce((n,c)=>n+c.copies,0),
    implementedCards:playable.length, executableCopies:playable.reduce((n,c)=>n+c.copies,0),
    pending:CATALOG.filter(c=>!SPECS[c.page]).map(c=>({page:c.page,name:c.name}))};
}
export function requireFullRetailImplementation():never {
  const c=coverage();
  throw new Error('Full retail mode is disabled: '+c.pending.length+' card effects pending, plus full-match wizard revival, physical/social events, and unresolved timing. No synthetic cards will be substituted.');
}
