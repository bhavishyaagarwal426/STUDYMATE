import {z} from 'zod';
import {readEvents} from './stream';
export type ProviderName='openai'|'anthropic'|'gemini'|'local';
export type Completion={text:string;inputTokens:number;outputTokens:number;provider:ProviderName;model:string};
export type Request={system:string;data:unknown;maxTokens:number;signal?:AbortSignal;onDelta?:(delta:string)=>void};
export interface AIProvider{name:ProviderName;model:string;complete:(request:Request)=>Promise<Completion>}
const eventSchema=z.object({type:z.string().optional(),delta:z.unknown().optional(),response:z.unknown().optional(),usage:z.unknown().optional(),message:z.unknown().optional(),candidates:z.unknown().optional(),usageMetadata:z.unknown().optional(),choices:z.unknown().optional()}).passthrough();
const usage=z.object({input_tokens:z.number().optional(),output_tokens:z.number().optional(),prompt_tokens:z.number().optional(),completion_tokens:z.number().optional()}).passthrough();

export function createProvider(verify=false):AIProvider{
  if(typeof window!=='undefined')throw new Error('Server-only AI provider');
  const name=z.enum(['openai','anthropic','gemini','local']).parse(process.env.AI_PROVIDER);
  const model=(verify?process.env.AI_VERIFY_MODEL:undefined)||process.env.AI_MODEL;
  if(!model||!/^[-a-zA-Z0-9._:]+$/.test(model))throw new Error('aiNotConfigured');
  const key={openai:process.env.OPENAI_API_KEY,anthropic:process.env.ANTHROPIC_API_KEY,gemini:process.env.GEMINI_API_KEY,local:process.env.AI_LOCAL_KEY}[name];
  if(name!=='local'&&!key)throw new Error('aiNotConfigured');
  return {name,model,async complete(request){
    let url:string,payload:unknown;const headers:Record<string,string>={'Content-Type':'application/json'};
    const data=JSON.stringify(request.data);
    if(data.length+request.system.length>160000)throw new Error('aiContextTooLarge');
    if(name==='openai'){
      url='https://api.openai.com/v1/responses';headers.Authorization=`Bearer ${key}`;
      payload={model,instructions:request.system,input:[{role:'user',content:data}],max_output_tokens:request.maxTokens,text:{format:{type:'json_object'}},stream:true,store:false};
    }else if(name==='anthropic'){
      url='https://api.anthropic.com/v1/messages';headers['x-api-key']=key!;headers['anthropic-version']=process.env.ANTHROPIC_API_VERSION||'2023-06-01';
      payload={model,system:request.system,messages:[{role:'user',content:data}],max_tokens:request.maxTokens,stream:true};
    }else if(name==='gemini'){
      url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;headers['x-goog-api-key']=key!;
      payload={systemInstruction:{parts:[{text:request.system}]},contents:[{role:'user',parts:[{text:data}]}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:request.maxTokens}};
    }else{
      const base=new URL(process.env.AI_LOCAL_URL||'http://127.0.0.1:11434/v1/');
      if(base.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(base.hostname))throw new Error('aiNotConfigured');
      url=new URL(base.pathname.replace(/\/?$/,'/')+'chat/completions',base.origin).href;
      if(key)headers.Authorization=`Bearer ${key}`;
      payload={model,messages:[{role:'system',content:request.system},{role:'user',content:data}],max_tokens:request.maxTokens,response_format:{type:'json_object'},stream:true};
    }
    const signal=AbortSignal.any([AbortSignal.timeout(45000),...(request.signal?[request.signal]:[])]);
    const response=await fetch(url,{method:'POST',headers,body:JSON.stringify(payload),signal});
    if(!response.ok||!response.body)throw new Error(response.status===429?'aiBusy':'aiUnavailable');
    let text='',inputTokens=0,outputTokens=0;
    for await(const raw of readEvents(response.body,signal)){
      const event=eventSchema.parse(raw);let delta='';
      if(name==='openai'){
        if(event.type==='response.output_text.delta'&&typeof event.delta==='string')delta=event.delta;
        if(['response.failed','error','response.incomplete'].includes(event.type||''))throw new Error('aiIncomplete');
        const parsed=z.object({usage:usage.optional()}).safeParse(event.response);
        if(parsed.success){inputTokens=parsed.data.usage?.input_tokens||inputTokens;outputTokens=parsed.data.usage?.output_tokens||outputTokens;}
      }else if(name==='anthropic'){
        if(event.type==='error')throw new Error('aiUnavailable');
        const parsed=z.object({text:z.string().optional()}).safeParse(event.delta);if(parsed.success)delta=parsed.data.text||'';
        const u=usage.safeParse(event.usage),m=z.object({usage}).safeParse(event.message);
        if(u.success)outputTokens=u.data.output_tokens||outputTokens;if(m.success)inputTokens=m.data.usage.input_tokens||inputTokens;
      }else if(name==='gemini'){
        const parsed=z.array(z.object({content:z.object({parts:z.array(z.object({text:z.string().optional()}).passthrough())}).optional(),finishReason:z.string().optional()}).passthrough()).safeParse(event.candidates);
        if(parsed.success){const candidate=parsed.data[0];if(candidate?.finishReason&&candidate.finishReason!=='STOP')throw new Error('aiIncomplete');delta=candidate?.content?.parts.map(p=>p.text||'').join('')||'';}
        const u=z.object({promptTokenCount:z.number().optional(),candidatesTokenCount:z.number().optional()}).safeParse(event.usageMetadata);
        if(u.success){inputTokens=u.data.promptTokenCount||inputTokens;outputTokens=u.data.candidatesTokenCount||outputTokens;}
      }else{
        const parsed=z.array(z.object({delta:z.object({content:z.string().nullable().optional()}).optional()}).passthrough()).safeParse(event.choices);if(parsed.success)delta=parsed.data[0]?.delta?.content||'';
        const u=usage.safeParse(event.usage);if(u.success){inputTokens=u.data.prompt_tokens||inputTokens;outputTokens=u.data.completion_tokens||outputTokens;}
      }
      text+=delta;if(text.length>100000)throw new Error('aiResponseTooLarge');if(delta)request.onDelta?.(delta);
    }
    if(!text.trim())throw new Error('aiIncomplete');
    return {text,inputTokens,outputTokens,provider:name,model};
  }};
}
