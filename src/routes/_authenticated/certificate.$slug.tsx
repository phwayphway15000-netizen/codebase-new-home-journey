import {createFileRoute,Link} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {Printer} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Workspace} from '@/components/academy/Workspace';
import {academyQuery,studentQuery} from '@/lib/lms-query';
import {readyLessons} from '@/lib/lesson-selection';
import {certificateCompletion} from '@/lib/student-learning';
import {pageHead} from '@/lib/metadata';
import logo from '@/assets/academy-logo.svg.asset.json';

export const Route=createFileRoute('/_authenticated/certificate/$slug')({
 loader:async({context})=>{await Promise.all([context.queryClient.ensureQueryData(studentQuery),context.queryClient.ensureQueryData(academyQuery)]);},
 head:()=>pageHead('Course certificate','View and print your completed Collin AI Marketing Academy course certificate.'),
 errorComponent:()=> <p role="alert">Certificate could not be loaded. Please try again.</p>,
 notFoundComponent:()=> <p>Certificate unavailable.</p>,
 component:CertificatePage,
});
function CertificatePage(){
 const {slug}=Route.useParams();const {data:s}=useSuspenseQuery(studentQuery);const {data:a}=useSuspenseQuery(academyQuery);
 const c=a.courses.find(c=>c.slug===slug);const enrolled=s.enrollments.some(e=>e.course_id===c?.id&&!e.revoked_at);
 const lessons=readyLessons(a.modules.filter(m=>m.course_id===c?.id),a.lessons);
 const completion=enrolled?certificateCompletion(lessons.map(l=>l.id),s.watchStats):null;
 return <Workspace title="Course certificate"><div className="print:hidden"><Button asChild variant="outline"><Link to="/my-courses">My courses</Link></Button></div>{c&&completion&&s.profile?<><div className="my-5 print:hidden"><Button onClick={()=>window.print()}><Printer/>Print / Save as PDF</Button></div><section className="certificate-sheet my-8 border-2 border-foreground px-5 py-12 text-center md:px-12 md:py-20"><img src={logo.url} alt="Collin AI Marketing Academy" width={64} height={64} className="mx-auto mb-6"/><p className="text-sm">Collin AI Marketing Academy</p><h1 className="mt-6 text-3xl font-semibold">Certificate of Completion</h1><p className="mt-10 text-sm text-muted-foreground">Awarded to</p><p className="mt-3 break-words text-2xl font-semibold">{s.profile.display_name||s.profile.email}</p><p className="mt-8 text-sm text-muted-foreground">For completing</p><p className="mt-3 text-xl font-medium">{c.title}</p><p className="mt-10 text-sm">Completion date: {completion.date}</p></section><style>{'@media print {body * {visibility:hidden} .certificate-sheet,.certificate-sheet * {visibility:visible} .certificate-sheet {position:absolute;inset:0;height:fit-content;margin:0} }'}</style></>:<p className="mt-8 text-muted-foreground">Complete all course lessons to get your certificate.</p>}</Workspace>;
}