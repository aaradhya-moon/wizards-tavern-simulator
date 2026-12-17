import { readFileSync } from 'node:fs';
import { coverage, requireFullRetailImplementation } from '../src/retail-cards.ts';
import { runRetailScenario } from '../src/retail-scenario.ts';
const [command,file]=process.argv.slice(2);
try {
  if(command==='coverage')console.log(JSON.stringify(coverage(),null,2));
  else if(command==='scenario'&&file)console.log(JSON.stringify(runRetailScenario(JSON.parse(readFileSync(file,'utf8'))),null,2));
  else if(command==='full')requireFullRetailImplementation();
  else throw Error('Usage: npm run retail -- coverage | scenario <input.json> | full');
} catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}
