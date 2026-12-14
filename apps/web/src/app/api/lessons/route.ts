import {z} from 'zod';
import {api,body,protect} from '@/server/http';
import {account} from '@/server/account';
import {rateLimit} from '@/server/rate-limit';
import {planLesson} from '@/server/teaching';
export const runtime='nodejs';
export const maxDuration=300;
export async function POST(request:Request){return api(async()=>{
  protect(request);const {user}=await account();await rateLimit(request,'ai-write',user.id);
  const {materialId,offset}=z.object({materialId:z.string().uuid(),offset:z.number().int().min(0).max(50000).default(0)}).strict().parse(await body(request));
  return planLesson(request,materialId,AbortSignal.any([request.signal,AbortSignal.timeout(180000)]),offset);
});}
export async function GET(){return api(async()=>{const {db}=await account();const {data,error}=await db.from('lessons').select('id,title,status,source_offset,created_at').order('created_at',{ascending:false}).limit(10);if(error)throw new Error('lessonRead');return data;});}
