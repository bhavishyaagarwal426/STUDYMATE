import {afterEach,describe,it,expect,vi} from 'vitest';
import {createProvider} from '../packages/ai/src/providers';
const original={...process.env};
afterEach(()=>{vi.unstubAllGlobals();for(const key of ['AI_PROVIDER','AI_MODEL','OPENAI_API_KEY','ANTHROPIC_API_KEY','GEMINI_API_KEY','AI_LOCAL_URL'])if(original[key]===undefined)delete process.env[key];else process.env[key]=original[key];});
describe('provider streaming adapters with mocked transports',()=>{
  for(const name of ['openai','anthropic','gemini','local'] as const)it(`reads ${name} text deltas without making a live request`,async()=>{
    process.env.AI_PROVIDER=name;process.env.AI_MODEL='evaluation-model';process.env.OPENAI_API_KEY='fake-evaluation-key';process.env.ANTHROPIC_API_KEY='fake-evaluation-key';process.env.GEMINI_API_KEY='fake-evaluation-key';
    const json='{"allowed":true,"reason":"learning"}';
    const event=name==='openai'?{type:'response.output_text.delta',delta:json}:name==='anthropic'?{type:'content_block_delta',delta:{type:'text_delta',text:json}}:name==='gemini'?{candidates:[{content:{parts:[{text:json}]},finishReason:'STOP'}]}:{choices:[{delta:{content:json}}]};
    const mock=vi.fn(async(_input:unknown,init:RequestInit)=>{expect(String(init.body)).not.toContain('fake-evaluation-key');return new Response('data: '+JSON.stringify(event)+'\n\n',{headers:{'Content-Type':'text/event-stream'}});});vi.stubGlobal('fetch',mock);
    const response=await createProvider().complete({system:'Return JSON.',data:{question:'Example'},maxTokens:100});expect(response.text).toBe(json);expect(mock).toHaveBeenCalledOnce();
  });
});
