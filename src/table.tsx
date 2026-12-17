import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { demo } from './rules.ts';
import type { Duel } from './rules.ts';
import type { Report } from '../server/reports.ts';
import './style.css';
const labels = [
  ['attacker','Attacking wizard'],['defender','Defending wizard'],['attackerHp','Attacker HP'],
  ['attackerMana','Attacker mana'],['defenderHp','Defender HP'],['cost','Spell cost'],
  ['power','Spell damage'],['attack','Attack d20'],['defense','Defense d20'],
  ['attackBonus','Attack modifier'],['defenseBonus','Defense modifier'],
  ['attackerGems','Attacker gems'],['defenderGems','Defender gems'],['spellNumber','Spell this turn'],
] as const;
function Table(){
  const [reports,setReports]=useState<Report[]>([]);
  const [feedback,setFeedback]=useState('');
  const [busy,setBusy]=useState(false);
  async function refresh(){
    const res=await fetch('/api/reports');
    if(!res.ok)throw new Error('Could not load reports');
    setReports(await res.json());
  }
  useEffect(()=>{void refresh().catch(e=>setFeedback(e.message));},[]);
  async function resolve(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    const input:Duel={...demo(crypto.randomUUID()),resource:form.get('resource')==='hp'?'hp':'mana'};
    for(const [key] of labels)input[key]=Number(form.get(key));
    setBusy(true);
    try{
      const res=await fetch('/api/duel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
      const row=await res.json();
      if(!res.ok)throw new Error(row.error??'The report was not saved');
      setFeedback(row.result.attackTotal+' vs '+row.result.defenseTotal+' · '+row.result.note+' Report saved.');
      await refresh();
    } catch(err){setFeedback(err instanceof Error?err.message:'Could not resolve the attack')}
    finally{setBusy(false)}
  }
  return <main>
    <small>INTERNAL PROTOTYPE · STANDARD DUEL</small><h1>Wizards Tavern</h1>
    <p>Resolve an opposed d20 roll and save a replay. These editable inputs are examples, not printed cards. The full deck and full-match play aren’t included yet.</p>
    <section><h2>Set up an attack</h2><form onSubmit={resolve}>
      <div className="grid">{labels.map(([key,label])=><label key={key}>{label}<input required type="number" name={key} defaultValue={demo()[key]}/></label>)}
      <label>Cost resource<select name="resource"><option value="mana">Mana</option><option value="hp">Health</option></select></label></div>
      <button disabled={busy}>Resolve and save</button>
    </form><output aria-live="polite">{feedback}</output></section>
    <section><h2>Saved reports</h2><div aria-live="polite">{reports.length?reports.map(row=><details key={row.id}>
      <summary>{row.result.outcome} · {row.result.attackTotal} vs {row.result.defenseTotal} · {new Date(row.createdAt).toLocaleString()}</summary>
      <pre>{JSON.stringify(row,null,2)}</pre>
    </details>):'No reports yet.'}</div></section>
  </main>
}
createRoot(document.querySelector('#app')!).render(<Table/>);
