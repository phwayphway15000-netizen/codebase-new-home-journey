import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Clock, Monitor, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { courseAccessQuery, courseAction } from '@/lib/course-access';

type Course = { id: string; slug: string; price_mmk: number | null; price_approved: boolean; access_days: number | null };
const features = [[Clock, '1–2 hours of recorded lessons'], [Monitor, 'Self-paced learning'], [ShieldCheck, 'Secure course access']] as const;
const day = (iso: string) => new Date(iso).toLocaleDateString();

export function CourseAccessPanel({ course, ready }: { course: Course; ready: boolean }) {
  const { user } = useAuth();
  const access = useQuery({ ...courseAccessQuery(user?.id ?? '', course.id), enabled: !!user });
  const action = courseAction({ signedIn: !!user, ready, access: user ? access.data : undefined, failed: !!user && access.isError });
  const list = <ul className="my-7 space-y-5 text-sm">{features.map(([Icon, label]) => <li key={label} className="flex items-center gap-3"><Icon className="size-4" />{label}</li>)}</ul>;
  if (action.kind === 'learn') return <aside className="border-t py-6 lg:border-l lg:border-t-0 lg:pl-8" aria-label="Your course access">
    <p className="text-sm text-muted-foreground">Your access</p>
    <p className="mt-3 text-2xl font-semibold">Active</p>
    <p className="mt-2 text-sm text-muted-foreground">Access until {day(action.expiresAt)}</p>
    {list}
    <Button asChild className="w-full"><Link to="/learn/$slug" params={{ slug: course.slug }}>Continue learning</Link></Button>
    <Button asChild variant="outline" className="mt-3 w-full"><Link to="/my-courses">My courses</Link></Button>
  </aside>;
  const signedIn = action.kind === 'checking' || action.signedIn;
  return <aside className="border-t py-6 lg:border-l lg:border-t-0 lg:pl-8" aria-label="Course access">
    <p className="text-sm text-muted-foreground">Course access</p>
    <p className="mt-3 text-2xl font-semibold">{course.price_mmk === null ? 'Enrollment not open' : `${course.price_mmk.toLocaleString()} MMK`}</p>
    <p className="mt-2 text-sm text-muted-foreground">{!course.price_approved ? `Temporary / DEMO · ${course.access_days ?? 'Unconfirmed'} days · not approved for enrollment` : course.access_days ? `${course.access_days} days of access` : 'Access period to be confirmed'}</p>
    {list}
    {action.kind === 'purchase' && action.note !== 'none' && <p role="status" className="mb-4 rounded-md border bg-surface p-3 text-sm">
      {action.note === 'ended' ? `Your access to this course ended${action.endedAt ? ` on ${day(action.endedAt)}` : ''}.` : action.note === 'inactive' ? 'Your access to this course is not active.' : 'We could not confirm your access right now.'}{' '}
      {action.note === 'unconfirmed' ? <>Already enrolled? Open <Link to="/my-courses" className="underline underline-offset-4">My courses</Link>.</> : 'You can enroll again below or contact support.'}
    </p>}
    <p className="mb-4 text-sm text-muted-foreground">{ready ? 'Enrollment open' : 'Enrollment not open yet'}</p>
    {action.kind === 'checking' ? <Button disabled aria-busy className="w-full">Checking your access…</Button>
      : ready ? <Button asChild className="w-full"><Link to={signedIn ? '/payments' : '/auth'}>{signedIn ? 'Continue to payment' : 'Sign in to enroll'}</Link></Button>
      : <Button disabled className="w-full">Payment not open</Button>}
    {action.kind !== 'checking' && <Button asChild variant="outline" className="mt-3 w-full"><Link to={signedIn ? '/redeem' : '/auth'}>{signedIn ? 'I have a redeem code' : 'Sign in to redeem a code'}</Link></Button>}
  </aside>;
}
