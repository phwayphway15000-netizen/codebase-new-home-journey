import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { academyQuery } from '@/lib/lms-query';
import { Workspace } from '@/components/academy/Workspace';
import { AdminCourseProgress } from '@/components/academy/AdminCourseProgress';
import { pageHead } from '@/lib/metadata';
export const Route = createFileRoute('/_authenticated/admin/progress')({ loader: ({ context }) => context.queryClient.ensureQueryData(academyQuery), head: () => pageHead('Student progress', 'Authorized course completion reports for Collin AI Marketing Academy.'), component: Progress });
function Progress() { const { data } = useSuspenseQuery(academyQuery); const [id, setId] = useState(''); const course = data.courses.find(c => c.id === id) ?? data.courses[0]; return <Workspace admin title="Student progress"><label htmlFor="progress-course" className="text-sm font-medium">Course</label><select id="progress-course" value={course?.id ?? ''} onChange={e => setId(e.target.value)} className="mt-2 block min-h-11 w-full max-w-lg rounded-md border bg-background px-3">{data.courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>{course && <AdminCourseProgress key={course.id} courseId={course.id} courseTitle={course.title}/>}</Workspace>; }
