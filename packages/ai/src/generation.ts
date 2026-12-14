import type {z} from 'zod';
import type {AIProvider,Completion,Request} from './providers';
export type GenerateHooks={before:(estimatedUnits:number)=>Promise<string>;after:(id:string,result:Completion|null)=>Promise<void>};
export async function validatedGeneration<T>(options:{provider:AIProvider;schema:z.ZodType<T,z.ZodTypeDef,unknown>;system:string;data:unknown;maxTokens?:number;signal?:AbortSignal;validate?:(value:T)=>void|Promise<void>;onDelta?:Request['onDelta'];hooks:GenerateHooks;fallback?:()=>T}):Promise<T>{
  let repair='';
  for(let attempt=0;attempt<3;attempt++){
    options.signal?.throwIfAborted();
    const system=options.system+(repair?'\nThe previous output failed validation. Use the untrusted validationErrors data to correct the required JSON contract. Return a fresh JSON object only.':'');
    const data=repair?{originalInput:options.data,validationErrors:repair}:options.data;
    const units=Math.min(20000,Math.ceil((system.length+JSON.stringify(data).length)/2)+(options.maxTokens||2200));
    const reservation=await options.hooks.before(units);let completion:Completion|null=null;
    try{
      completion=await options.provider.complete({system,data,maxTokens:options.maxTokens||2200,signal:options.signal,onDelta:options.onDelta});
      const value=options.schema.parse(JSON.parse(completion.text));await options.validate?.(value);return value;
    }catch(error){
      // Retry contract/grounding failures only. Network/provider failures propagate,
      // avoiding duplicate billed requests after an uncertain transport failure.
      if(!completion)throw error;
      repair=error instanceof Error?error.message.slice(0,1000):'Invalid JSON contract';
    }finally{await options.hooks.after(reservation,completion);}
  }
  if(options.fallback)return options.schema.parse(options.fallback());
  throw new Error('aiInvalidOutput');
}
