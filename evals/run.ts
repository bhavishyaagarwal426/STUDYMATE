import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {z} from 'zod';
import {demoSteps,demoChunk,demoVisuals} from '../packages/core/src/demo-lesson';
import {stepSchema,progressSchema,outlineSchema} from '../packages/core/src/lesson';
import {visualSchema} from '../packages/core/src/visual';
import {verifyCalculation} from '../packages/core/src/arithmetic';
import {validateCitations,validateOutlineSources,extractiveFallback} from '../packages/ai/src/grounding';
import {retrieve} from '../packages/ai/src/retrieval';
import {validatedGeneration,type GenerateHooks} from '../packages/ai/src/generation';
import {readEvents} from '../packages/ai/src/stream';
import {promptBundle} from '../packages/ai/src/prompt-bundle';
import type {AIProvider,Request} from '../packages/ai/src/providers';

type Case={id:string;kind:string;name:string;accept:boolean;patch?:Record<string,unknown>;input?:unknown;base?:number;text?:string};
const cases:Case[]=JSON.parse(readFileSync(new URL('./cases.json',import.meta.url),'utf8'));
const progress={currentStep:0,phase:0,completedSteps:[],understanding:{},attempts:{},bookmarks:[],notes:[],language:'en',speed:1};
const hooks:GenerateHooks={before:async()=>crypto.randomUUID(),after:async()=>{}};
function fake(complete:AIProvider['complete']):AIProvider{return {name:'local',model:'evaluation-fixture',complete};}
const result=(text:string)=>({text,inputTokens:1,outputTokens:1,provider:'local' as const,model:'evaluation-fixture'});

async function run(test:Case){
  switch(test.kind){
    case 'step':stepSchema.parse({...demoSteps[0],...test.patch});return;
    case 'citation':validateCitations(test.input as Parameters<typeof validateCitations>[0],[demoChunk],false);return;
    case 'visual':visualSchema.parse({...demoVisuals[test.base!],...test.patch});return;
    case 'math':verifyCalculation(test.input as Parameters<typeof verifyCalculation>[0]);return;
    case 'progress':progressSchema.parse({...progress,...test.patch});return;
    case 'outline':{
      const plan=outlineSchema.parse({title:'Example',concepts:[{id:'c1',title:'Example',chunkIds:['20000000-0000-4000-8000-000000000002'],mode:'read'}]});validateOutlineSources(plan,[demoChunk]);return;
    }
    case 'retrieval':{
      const other={...demoChunk,id:'20000000-0000-4000-8000-000000000002',text:'पौधों में प्रकाश संश्लेषण होता है।'};
      assert.equal(retrieve([demoChunk,other],'प्रकाश संश्लेषण',[],1)[0].id,other.id);return;
    }
    case 'stream':{
      const bytes=new TextEncoder().encode('data: '+JSON.stringify({delta:test.text})+'\r\n\r\n'),stream=new ReadableStream<Uint8Array>({start(controller){for(let i=0;i<bytes.length;i+=2)controller.enqueue(bytes.slice(i,i+2));controller.close();}});
      const events=[];for await(const event of readEvents(stream))events.push(event);assert.equal(events[0].delta,test.text);return;
    }
    case 'repair':{
      const calls:Request[]=[];const marker='MALICIOUS_DIAGNOSTIC_OVERRIDE';
      const model=fake(async request=>{calls.push(request);return result(calls.length===1?JSON.stringify({allowed:marker}):'{"allowed":true}');});
      await validatedGeneration({provider:model,schema:z.object({allowed:z.literal(true)}).strict(),system:'Return a JSON object.',data:{source:'Untrusted material'},hooks});
      assert.equal(calls.length,2);assert.equal(calls[1].system.includes(marker),false);assert.ok(JSON.stringify(calls[1].data).includes(marker));return;
    }
    case 'fallback':{
      let attempts=0;const model=fake(async()=>{attempts++;return result('{}');});
      const step=await validatedGeneration({provider:model,schema:stepSchema,system:'Return a source-linked teaching JSON object.',data:{source:demoChunk},hooks,fallback:()=>extractiveFallback(demoChunk)});
      assert.equal(attempts,3);assert.equal(step.confidence,'low');validateCitations(step,[demoChunk],true);return;
    }
    case 'prompts':{
      const directory=new URL('../prompts/v1/',import.meta.url),files=readdirSync(directory).filter(name=>name.endsWith('.md'));assert.equal(files.length,12);
      for(const file of files){const text=readFileSync(new URL(file,directory),'utf8');assert.equal(text,promptBundle[file.slice(0,-3) as keyof typeof promptBundle]);for(const term of ['Version: 1.0.0','nickname','untrusted data','120 words','JSON','under-13','General knowledge'])assert.ok(text.includes(term),`${file}: ${term}`);}return;
    }
    default:throw new Error('Unknown evaluation kind');
  }
}
let failed=0;
for(const test of cases){
  let accepted=true;try{await run(test);}catch{accepted=false;}
  if(accepted!==test.accept){failed++;console.error(`FAIL ${test.id}: ${test.name}`);}else console.log(`PASS ${test.id}: ${test.name}`);
}
for(const visual of demoVisuals)visualSchema.parse(visual);
console.log(`${cases.length-failed}/${cases.length} contract evaluations passed; ${demoVisuals.length} authored visual contracts validated. No provider API was called.`);
if(failed)process.exitCode=1;
