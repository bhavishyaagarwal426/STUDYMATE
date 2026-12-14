import {z} from 'zod';
import {api,ApiError,body,protect} from '@/server/http';
import {ownedLesson,generateStep} from '@/server/teaching';
import {approaches,languages} from '@studymate/core/lesson';
import {rateLimit} from '@/server/rate-limit';
export const runtime='nodejs';
export const maxDuration=300;
type Context={params:Promise<{id:string;n:string}>};
export async function GET(request:Request,{params}:Context){return api(async()=>{
  const {id,n}=await params,{db,user}=await ownedLesson(id),url=new URL(request.url);await rateLimit(request,'lesson-read',user.id);
  const ordinal=z.coerce.number().int().min(0).max(11).parse(n),language=z.enum(languages).parse(url.searchParams.get('language')||'en'),approach=z.enum(approaches).parse(url.searchParams.get('approach')||'standard');
  const {data}=await db.from('lesson_steps').select('content').eq('lesson_id',id).eq('ordinal',ordinal).eq('language',language).eq('approach',approach).eq('status','ready').maybeSingle();
  if(!data)throw new ApiError(404,'stepNotReady');return data.content;
});}
export async function POST(request:Request,{params}:Context){
  try{
    protect(request);const {id,n}=await params,{user}=await ownedLesson(id);await rateLimit(request,'ai-write',user.id);
    const ordinal=z.coerce.number().int().min(0).max(11).parse(n),input=z.object({language:z.enum(languages),approach:z.enum(approaches).default('standard')}).strict().parse(await body(request));
    const requestId=crypto.randomUUID(),encoder=new TextEncoder(),abort=new AbortController();const deadline=setTimeout(()=>abort.abort(),180000);
    const disconnect=()=>abort.abort();request.signal.addEventListener('abort',disconnect,{once:true});
    const stream=new ReadableStream({
      async start(controller){
        let open=true;const emit=(data:unknown)=>{if(open&&!abort.signal.aborted)controller.enqueue(encoder.encode('data: '+JSON.stringify(data)+'\n\n'));};
        const heartbeat=setInterval(()=>emit({type:'heartbeat'}),10000);
        try{const result=await generateStep(id,ordinal,input.language,input.approach,abort.signal,emit);emit({type:'ready',...result,requestId});}
        catch(error){emit({type:'error',code:error instanceof ApiError?error.code:error instanceof Error&&/^ai[A-Z]/.test(error.message)?error.message:'teacherUnavailable',requestId});}
        finally{clearTimeout(deadline);clearInterval(heartbeat);request.signal.removeEventListener('abort',disconnect);open=false;try{controller.close();}catch{/* Client closed. */}}
      },
      cancel(){abort.abort();}
    });
    return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no','X-Request-ID':requestId}});
  }catch(error){return api(async()=>{throw error;});}
}
