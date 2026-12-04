import { Link } from '@tanstack/react-router';
import { DEFAULT_ENROLL_GUIDANCE, enrollmentContacts, priceLine } from '@/lib/enrollment-contact';
import { EnrollContacts } from './EnrollContacts';

type Course = { id: string; slug: string; title: string; description: string; status?: string; price_mmk: number | null; price_approved: boolean; access_days: number | null };
/** Shown to a signed-in student with no course: how to enroll, who to contact, and the priced course list. */
export function NoCourseGuide({ email, settings, courses }: { email: string; settings: { key: string; value: string; published: boolean }[]; courses: Course[] }) {
  const guidance = enrollmentContacts(settings).guidance ?? DEFAULT_ENROLL_GUIDANCE;
  const priced = courses.filter(c => priceLine(c));
  return <div className="max-w-3xl">
    <section aria-labelledby="enroll-guide" className="rounded-lg border bg-surface p-5 md:p-6">
      <h2 id="enroll-guide" className="text-xl font-semibold">How to get your course</h2>
      <p lang="my" className="mt-3 whitespace-pre-line text-sm leading-7">{guidance}</p>
      {email && <p className="mt-4 text-sm">Your account email: <span className="break-all font-medium">{email}</span></p>}
      <EnrollContacts settings={settings} className="mt-5 sm:max-w-sm" />
    </section>
    <section aria-labelledby="priced-courses" className="mt-10">
      <h2 id="priced-courses" className="text-xl font-semibold">Courses</h2>
      {priced.length ? <ul className="mt-4 divide-y border-y">{priced.map(c => <li key={c.id}><Link to="/courses/$slug" params={{ slug: c.slug }} className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4 hover:bg-surface focus-visible:bg-surface"><span className="min-w-0"><span className="block font-medium">{c.title}</span><span className="mt-1 block text-sm text-muted-foreground">{priceLine(c)}</span></span><span className="text-sm underline underline-offset-4">View</span></Link></li>)}</ul>
        : <p className="mt-4 border-y py-4 text-sm text-muted-foreground">Course prices will be announced soon. <Link to="/courses" className="underline underline-offset-4">See all courses</Link></p>}
    </section>
  </div>;
}
