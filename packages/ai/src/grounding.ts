import type {SourceChunk,TeachingStep,Outline} from '@studymate/core/lesson';
export function validateOutlineSources(outline:Outline,chunks:SourceChunk[]){
  if(outline.concepts.some(concept=>concept.chunkIds.some(id=>!chunks.some(chunk=>chunk.id===id))))throw new Error('Use only supplied source UUIDs');
}
export function validateCitations(value:{citations:Array<{chunkId:string;quote:string}>;grounding:string},chunks:SourceChunk[],requireSource:boolean){
  if(value.grounding==='source'&&!value.citations.length)throw new Error('Source-grounded answers need a citation');
  if(requireSource&&(value.grounding!=='source'||!value.citations.length))throw new Error('Source citations required');
  if(value.grounding==='general'&&value.citations.length)throw new Error('General knowledge must not invent source references');
  for(const citation of value.citations){const chunk=chunks.find(c=>c.id===citation.chunkId);if(!chunk||!chunk.text.includes(citation.quote))throw new Error('Citation quote is not an exact source passage');}
}
export function extractiveFallback(chunk:SourceChunk):TeachingStep{
  const text=chunk.text.trim(),words=[...text.matchAll(/\S+/g)];
  const last=words[Math.min(39,words.length-1)];
  const quote=text.slice(0,Math.min(300,last?last.index!+last[0].length:300));
  return {exampleKind:'source',calculation:null,title:'Read the source together',mode:'read',hook:'Let’s pause and read this passage.',explanation:quote,example:'A verified explanation could not be prepared. Keep this passage for review rather than guessing.',check:{question:'Would you like to review the source again?',answer:'Return to the source whenever you need.'},words:[],visual:null,citations:[{chunkId:chunk.id,quote}],grounding:'source',confidence:'low'};
}
