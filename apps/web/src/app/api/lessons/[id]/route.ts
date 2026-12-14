import {api,ApiError} from '@/server/http';
import {ownedLesson} from '@/server/teaching';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){return api(async()=>{
  const {id}=await params,{db,user,lesson}=await ownedLesson(id);if(lesson.status!=='ready')throw new ApiError(409,'lessonBusy');
  const {data:progress}=await db.from('lesson_progress').select('progress').eq('lesson_id',id).eq('user_id',user.id).maybeSingle();
  return {id,materialId:lesson.material_id,nextOffset:lesson.next_offset,totalUnits:lesson.total_units,sourceOffset:lesson.source_offset,title:lesson.title,outline:lesson.outline,defaultSpeed:lesson.profile?.speed==='slow'?.75:lesson.profile?.speed==='fast'?1.25:1,language:lesson.language,progress:progress?.progress||null,provider:process.env.AI_PROVIDER||'unconfigured',model:process.env.AI_MODEL||''};
});}
