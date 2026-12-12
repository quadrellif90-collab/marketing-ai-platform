import { createRequire } from 'node:module';
import { join } from 'node:path';
import { marketingPlan } from '../src/marketing-plan.mjs';

const directory=process.env.STUDIO55_EVAL_DIRECTORY;
if(!directory)throw Error('Indica la cartella di installazione opzionale in STUDIO55_EVAL_DIRECTORY.');
const require=createRequire(join(directory,'package.json'));
process.env.NODE_ENV='production';
const unexpectedFetch=globalThis.fetch;
globalThis.fetch=async()=>{throw Error('Il collaudo sintetico non usa la rete.');};
try {
  const {createExperiment,runExperiment}=await import(require.resolve('@voltagent/evals'));
  const {scorers}=await import(require.resolve('@voltagent/scorers'));
  const planner=marketingPlan();
  const valid=planner.draft(
    planner.brief({task:'Campagna feriale',offer:'Giornata al mare',goal:'Prenotazioni',channel:'instagram'}),
    {name:'Spiaggia dimostrativa',sector:'Turismo'});
  const dataset={name:'Piani Studio55',items:[
    {input:valid,expected:'valido'},
    {input:{...valid,actions:valid.actions.slice(0,1)},expected:'incompleto'},
    {input:{...valid,actions:valid.actions.map(action=>({...action,metric:''}))},expected:'incompleto'}
  ]};
  const experiment=createExperiment({
    id:'studio55-plans',label:'Qualità strutturale dei piani',dataset,
    runner:async ({item})=>{
      try {planner.read(item.input,{minimumActions:3});return {output:'valido'};}
      catch {return {output:'incompleto'};}
    },
    scorers:[scorers.exactMatch],passCriteria:{type:'meanScore',min:1}
  });
  const result=await runExperiment(experiment);
  const {totalCount,errorCount,meanScore,criteria}=result.summary;
  console.log(JSON.stringify({totalCount,errorCount,meanScore,passed:criteria.every(item=>item.passed)}));
  if(errorCount||criteria.some(item=>!item.passed))process.exitCode=1;
} finally {
  globalThis.fetch=unexpectedFetch;
}
