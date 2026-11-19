import { useCallback } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { academyQuery, studentQuery } from '@/lib/lms-query';
import { LearningPage } from '@/components/academy/StudentPages';
import { pageHead } from '@/lib/metadata';
export const Route=createFileRoute('/_authenticated/learn/$slug')({validateSearch:(search:Record<string,unknown>):{lesson?:string}=>typeof search['lesson']==='string'?{lesson:search['lesson']}:{},loader:({context})=>Promise.all([context.queryClient.ensureQueryData(studentQuery),context.queryClient.ensureQueryData(academyQuery)]),head:()=>pageHead('Learning player','Learn your course and resume saved lesson progress.'),component:LearningRoute});
function LearningRoute(){
  const {slug}=Route.useParams();const {lesson}=Route.useSearch();const navigate=Route.useNavigate();
  const select=useCallback((id:string)=>{void navigate({search:{lesson:id},replace:true});},[navigate]);
  return <LearningPage key={slug} slug={slug} lessonId={lesson} onSelect={select}/>;
}