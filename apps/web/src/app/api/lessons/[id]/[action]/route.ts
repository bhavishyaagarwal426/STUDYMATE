import {z} from 'zod';
import {api,ApiError,body,protect} from '@/server/http';
import {ownedLesson,answerDoubt} from '@/server/teaching';
import {storageAdmin} from '@/server/materials';
import {progressSchema,languages} from '@studymate/core/lesson';
import {rateLimit} from '@/server/rate-limit';
export const runtime='nodejs';
export const maxDuration=300;
export async function POST(request:Request,{params}:{params:Promise<{id:string;action:string}>}){return api(async()=>{
  protect(request);const {id,action}=await params,{db,user}=await ownedLesson(id);await rateLimit(request,'lesson-write',user.id);
  const input=await body(request,65536);
  if(action==='progress'){
    const progress=progressSchema.parse(input);const {error}=await db.rpc('save_lesson_progress',{p_id:id,p_progress:progress});if(error)throw new ApiError(409,'saveFailed');return {ok:true};
  }
  if(action==='doubt'){
    const parsed=z.object({ordinal:z.number().int().min(0).max(11),question:z.string().trim().min(1).max(1000),language:z.enum(languages)}).strict().parse(input);
    return answerDoubt(id,parsed.ordinal,parsed.question,parsed.language,AbortSignal.any([request.signal,AbortSignal.timeout(180000)]));
  }
  if(action==='feedback'){
    const parsed=z.object({ordinal:z.number().int().min(0).max(11),rating:z.enum(['helpful','unhelpful','mistake']),comment:z.string().max(1000).default('')}).strict().parse(input);
    const {error}=await storageAdmin().from('feedback').insert({user_id:user.id,lesson_id:id,...parsed});if(error)throw new ApiError(409,'saveFailed');return {ok:true};
  }
  throw new ApiError(404,'notFoundTitle');
});}
