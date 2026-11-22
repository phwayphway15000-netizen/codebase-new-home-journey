import {hasActiveAccess} from './lms-rules';
import {readyLessons} from './lesson-selection';
import {courseCompletion} from './watch-segments';

type Course={id:string;slug:string;title:string};
type Module={id:string;course_id:string;position:number};
type Lesson={id:string;module_id:string;title:string;position:number;status:string;video_status:string};
type Enrollment={course_id:string;expires_at:string;revoked_at:string|null};
type Position={lesson_id:string;position_seconds:number;updated_at:string};
type Stat={lesson_id:string;completed_at:string|null;watched_seconds?:number;updated_at?:string};

export function continueLearning(courses:Course[],modules:Module[],lessons:Lesson[],enrollments:Enrollment[],progress:Position[],stats:Stat[]) {
  const candidates=courses.flatMap(course=>{
    if(!enrollments.some(e=>e.course_id===course.id&&hasActiveAccess(e)))return [];
    const eligible=readyLessons(modules.filter(m=>m.course_id===course.id),lessons);
    const completion=courseCompletion(eligible.map(l=>l.id),stats);
    if(completion.percent===100)return [];
    return eligible.flatMap(lesson=>{
      const stat=stats.find(s=>s.lesson_id===lesson.id);if(stat?.completed_at)return [];
      const position=progress.find(p=>p.lesson_id===lesson.id);
      if(!(position&&position.position_seconds>0)&&!((stat?.watched_seconds??0)>0))return [];
      const updated=Math.max(Date.parse(position?.updated_at??'')||0,Date.parse(stat?.updated_at??'')||0);
      return [{course,lesson,position:position?.position_seconds??0,updated,...completion}];
    });
  });
  return candidates.sort((a,b)=>b.updated-a.updated)[0]??null;
}

export function certificateCompletion(lessonIds:string[],stats:{lesson_id:string;completed_at:string|null}[]) {
  const result=courseCompletion(lessonIds,stats);
  if(result.total===0||result.percent!==100)return null;
  const dates=stats.filter(s=>lessonIds.includes(s.lesson_id)&&s.completed_at).map(s=>Date.parse(s.completed_at??'')).filter(Number.isFinite);
  if(dates.length<result.total)return null;
  return {date:new Date(Math.max(...dates)).toISOString().slice(0,10),...result};
}