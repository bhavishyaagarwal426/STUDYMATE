import type {SourceChunk} from '@studymate/core/lesson';
import type {Page} from '@studymate/core/material';
export type SourceUnit={chunkId:string;quote:string;page:number;paragraph:number;sentence:number;words:string[]};
export function sourceUnits(pages:Page[],chunks:SourceChunk[]):SourceUnit[]{
  const sentences=new Intl.Segmenter(undefined,{granularity:'sentence'}),words=new Intl.Segmenter(undefined,{granularity:'word'}),units:SourceUnit[]=[];
  for(const page of pages){
    const onPage=chunks.filter(chunk=>chunk.page_start<=page.number&&chunk.page_end>=page.number);
    for(const [paragraphIndex,paragraph]of page.text.split(/\n{2,}/).entries()){
      let sentenceIndex=0;
      for(const sentence of sentences.segment(paragraph)){
        let remaining=sentence.segment.trim();
        while(remaining.length){
          let end=Math.min(180,remaining.length);
          if(end<remaining.length){const space=remaining.lastIndexOf(' ',end);if(space>80)end=space;else if(/[\uD800-\uDBFF]/.test(remaining[end-1]))end--;}
          const quote=remaining.slice(0,end).trim();remaining=remaining.slice(end).trim();
          const chunk=onPage.find(candidate=>candidate.text.includes(quote));
          if(quote.length>=8&&chunk)units.push({chunkId:chunk.id,quote,page:page.number,paragraph:paragraphIndex,sentence:sentenceIndex,words:[...words.segment(quote)].filter(word=>word.isWordLike).map(word=>word.segment)});
          if(units.length>50000)throw new Error('sourceTooDetailed');
        }
        sentenceIndex++;
      }
    }
  }
  return units;
}
export function retrieve(chunks:SourceChunk[],question:string,currentIds:string[]=[],limit=4){
  const words=new Set(question.toLocaleLowerCase().match(/[\p{L}\p{M}\p{N}]{2,}/gu)||[]);
  return chunks.map((chunk,index)=>({chunk,index,score:[...words].reduce((score,word)=>score+(chunk.text.toLocaleLowerCase().includes(word)?1:0),0)+(currentIds.includes(chunk.id)?2:0)}))
    .sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,limit).map(item=>item.chunk);
}
export function planningSample(chunks:SourceChunk[],limit=40){
  if(chunks.length<=limit)return chunks;
  return Array.from({length:limit},(_,i)=>chunks[Math.floor(i*(chunks.length-1)/(limit-1))]);
}
