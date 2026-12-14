// A bounded SSE reader shared by the server adapters and browser lesson client.
export async function* readEvents(stream:ReadableStream<Uint8Array>,signal?:AbortSignal){
  const reader=stream.getReader(),decoder=new TextDecoder();let buffer='',total=0;
  try{
    while(true){
      signal?.throwIfAborted();const {done,value}=await reader.read();
      if(done){buffer+=decoder.decode();const data=buffer.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');if(data&&data!=='[DONE]')yield JSON.parse(data) as Record<string,unknown>;break;}total+=value.byteLength;if(total>2*1024*1024)throw new Error('aiResponseTooLarge');
      buffer=(buffer+decoder.decode(value,{stream:true})).replace(/\r\n/g,'\n');
      let end:number;
      while((end=buffer.indexOf('\n\n'))>=0){
        const block=buffer.slice(0,end);buffer=buffer.slice(end+2);
        const data=block.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
        if(!data||data==='[DONE]')continue;
        yield JSON.parse(data) as Record<string,unknown>;
      }
    }
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
