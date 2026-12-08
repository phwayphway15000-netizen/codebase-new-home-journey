import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Clock, Monitor, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { courseAccessQuery, courseAction } from '@/lib/course-access';
import { enrollmentOpen } from '@/lib/enrollment-contact';
import { EnrollContacts } from './EnrollContacts';

type Course = { id: string; slug: string; price_mmk: number | null; price_approved: boolean; access_days: number | null };
const features = [[Clock, '1–2 hours of recorded lessons'], [Monitor, 'Self-paced learning'], [ShieldCheck, 'Watch after signing in']] as const;
const day = (iso: string) => new Date(iso).toLocaleDateString();

const frame = 'border-t py-6 lg:border-l lg:border-t-0 lg:pl-8';
export function CourseAccessPanel({ course, settings, className = frame }: { course: Course; settings: { key: string; value: string; published: boolean }[]; className?: string }) {
  const { user } = useAuth();
  const access = useQuery({ ...courseAccessQuery(user?.id ?? '', course.id), enabled: !!user });
  const action = courseAction({ signedIn: !!user, ready: enrollmentOpen(course), access: user ? access.data : undefined, failed: !!user && access.isError });
  const list = <ul className="mt-7 space-y-5 text-sm">{features.map(([Icon, label]) => <li key={label} className="flex items-center gap-3"><Icon className="size-4" />{label}</li>)}</ul>;
  if (action.kind === 'learn') return <aside className={className} aria-label="Your course access">
    <p className="text-sm text-muted-foreground">Your access</p>
    <p className="mt-3 text-2xl font-semibold">Active</p>
    <p className="mt-2 text-sm text-muted-foreground">Access until {day(action.expiresAt)}</p>
    <Button asChild className="mt-5 min-h-12 w-full"><Link to="/learn/$slug" params={{ slug: course.slug }}>Continue learning</Link></Button>
    <Button asChild variant="outline" className="mt-3 w-full"><Link to="/my-courses">My courses</Link></Button>
    {list}
  </aside>;
  const signedIn = action.kind === 'checking' || action.signedIn; const open = enrollmentOpen(course);
  return <aside className={className} aria-label="Course access">
    <p className="text-sm text-muted-foreground">Course access</p>
    <p className="mt-3 text-2xl font-semibold">{open ? `${course.price_mmk!.toLocaleString('en')} MMK` : 'Enrollment not open yet'}</p>
    {open && <p className="mt-2 text-sm text-muted-foreground">{course.access_days} days of access</p>}
    {action.kind === 'purchase' && action.note !== 'none' && <p role="status" className="mt-4 rounded-md border bg-surface p-3 text-sm">
      {action.note === 'ended' ? `Your access to this course ended${action.endedAt ? ` on ${day(action.endedAt)}` : ''}.` : action.note === 'inactive' ? 'Your access to this course is not active.' : 'We could not confirm your access right now.'}{' '}
      {action.note === 'unconfirmed' ? <>Already enrolled? Open <Link to="/my-courses" className="underline underline-offset-4">My courses</Link>.</> : 'Contact us below to enroll again.'}
    </p>}
    {action.kind === 'checking' ? <Button disabled aria-busy className="mt-5 w-full">Checking your access…</Button>
      : open ? <><EnrollContacts settings={settings} className="mt-5" /><p className="mt-3 text-sm text-muted-foreground">{signedIn ? <>After paying, send us your account email{user?.email ? <> <span className="break-all font-medium text-foreground">{user.email}</span></> : null} and we will open the course for you.</> : <>Pay through Messenger or Viber, then tell us the email you will use. <Link to="/auth" className="underline underline-offset-4">Sign in or create an account</Link>.</>}</p></>
      : null}
    {list}
  </aside>;
}
