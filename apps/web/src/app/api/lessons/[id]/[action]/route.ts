import {z} from 'zod';
import {api,ApiError,body,protect} from '@/server/http';
import {ownedLesson,answerDoubt} from '@/server/teaching';
import {storageAdmin} from '@/server/materials';
import {progressSchema,languages,reviewRatingSchema} from '@studymate/core/lesson';
import {rateLimit} from '@/server/rate-limit';
import {getLessonFlashcards,lessonFlashcards,lessonQuiz,reviewFlashcard,submitQuiz} from '@/server/study-tools';
export const runtime='nodejs';
export const maxDuration=300;
export async function GET(request:Request,{params}:{params:Promise<{id:string;action:string}>}){return api(async()=>{
  const {id,action}=await params,{user}=await ownedLesson(id);await rateLimit(request,'lesson-read',user.id);
  if(action==='flashcards')return getLessonFlashcards(id);
  if(action==='quiz')return lessonQuiz(id);
  throw new ApiError(404,'notFoundTitle');
});}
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
  if(action==='flashcards')return lessonFlashcards(id);
  if(action==='quiz'){
    await rateLimit(request,'ai-write',user.id);
    return lessonQuiz(id,true);
  }
  if(action==='review'){
    const parsed=z.object({cardId:z.string().uuid(),rating:reviewRatingSchema}).strict().parse(input);
    const {data:card,error}=await db.from('lesson_flashcards').select('id').eq('id',parsed.cardId).eq('lesson_id',id).maybeSingle();
    if(error||!card)throw new ApiError(404,'flashcardNotFound');
    return reviewFlashcard(parsed.cardId,parsed.rating);
  }
  if(action==='quiz-attempt'){
    await rateLimit(request,'quiz-submit',user.id);
    const parsed=z.object({quizId:z.string().uuid(),answers:z.array(z.object({questionId:z.string().min(1).max(40),answer:z.string().max(300).nullable()}).strict()).min(5).max(10)}).strict().parse(input);
    return submitQuiz(id,parsed.quizId,parsed.answers);
  }
  throw new ApiError(404,'notFoundTitle');
});}
