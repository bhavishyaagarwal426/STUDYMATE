import {redirect} from 'next/navigation';
import {ownedLesson} from '@/server/teaching';
import {TeacherSession} from '@/components/teacher-session';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{locale:string;id:string}>}){
  const {locale,id}=await params;const session=await ownedLesson(id).catch(()=>null);if(!session)redirect(`/${locale}/account`);
  return <TeacherSession key={id} lessonId={id}/>;
}
