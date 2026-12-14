import {describe,it,expect} from 'vitest';
import {demoSteps,demoChunk,demoVisuals} from '../packages/core/src/demo-lesson';
import {stepSchema} from '../packages/core/src/lesson';
import {visualSchema} from '../packages/core/src/visual';
import {sourceUnits} from '../packages/ai/src/retrieval';
import {chunkPages} from '../packages/ingest/src/text';
import {arithmetic} from '../packages/core/src/arithmetic';
import {validateCitations,extractiveFallback} from '../packages/ai/src/grounding';
import {validatedGeneration} from '../packages/ai/src/generation';

describe('bounded, source-linked teaching',()=>{
  it('validates all eleven renderer payloads and authored steps',()=>{
    for(const visual of demoVisuals)expect(()=>visualSchema.parse(visual)).not.toThrow();
    for(const step of demoSteps){expect(()=>stepSchema.parse(step)).not.toThrow();expect(()=>validateCitations(step,[demoChunk],true)).not.toThrow();}
  });
  it('walks source sentences in order with exact chunk and word references',()=>{const pages=[{number:7,text:'First source sentence. Second source sentence. '+('A long source description '.repeat(40))}];const chunks=chunkPages(pages).map((chunk,index)=>({...chunk,id:`10000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`}));const units=sourceUnits(pages,chunks);expect(units.length).toBeGreaterThan(3);expect(units[0].quote).toBe('First source sentence.');for(const unit of units){expect(unit.quote.length).toBeLessThanOrEqual(180);expect(chunks.find(chunk=>chunk.id===unit.chunkId)?.text).toContain(unit.quote);expect(unit.page).toBe(7);}});
  it('rejects fabricated source quotes and empty source citations',()=>{
    expect(()=>validateCitations({grounding:'source',citations:[]},[demoChunk],false)).toThrow();
    expect(()=>validateCitations({grounding:'source',citations:[{chunkId:demoChunk.id,quote:'Invented words'}]},[demoChunk],true)).toThrow();
  });
  it('computes arithmetic without executing code',()=>{
    expect(arithmetic('2+3*4')).toBe(14);expect(arithmetic('-2^2')).toBe(-4);expect(()=>arithmetic('process.exit()')).toThrow();expect(()=>arithmetic('1/0')).toThrow();
  });
  it('performs at most two repairs before a validated extractive fallback',async()=>{
    let count=0;const step=await validatedGeneration({provider:{name:'local',model:'test',complete:async()=>{count++;return {text:'{}',inputTokens:1,outputTokens:1,provider:'local',model:'test'};}},schema:stepSchema,system:'JSON',data:{},hooks:{before:async()=>String(count),after:async()=>{}},fallback:()=>extractiveFallback(demoChunk)});
    expect(count).toBe(3);expect(step.confidence).toBe('low');expect(step.citations[0].quote).toBe(demoChunk.text.slice(0,step.citations[0].quote.length));
  });
});
