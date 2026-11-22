import { SiteFooter } from "@/components/academy/SiteFooter";
import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { NavigationSection } from "@/components/home/NavigationSection";
import { DealsAndUpdatesHeroSection } from "@/components/home/DealsAndUpdatesHeroSection";
import { lazy } from 'react';
import { DeferredPublicSection } from '@/components/home/DeferredPublicSection';
import { prefetchAcademy } from "@/lib/public-academy-query";
import { CourseCardsLoading, ProgressivePublicData, PublicPagePending } from '@/components/academy/PublicLoading';
const description =
  "Practical AI marketing courses: AI Marketing Strategy and AI Content Creation. Self-paced recorded lessons with limited-term access.";
const CourseCatalogSection = lazy(() => import('@/components/home/CourseCatalogSection').then(m => ({ default: m.CourseCatalogSection })));

export const Route = createFileRoute("/")({
  loader: ({ context }) => { prefetchAcademy(context.queryClient); },
  pendingComponent: PublicPagePending,
  pendingMs: 0,
  head: () => ({
    meta: [
      { title: "Collin AI Marketing Academy" },
      { name: "description", content: description },
      { property: "og:title", content: "Collin AI Marketing Academy" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <main className="min-h-screen bg-background px-4 py-4 md:px-11 md:py-8">
      <div className="mx-auto w-full max-w-[1352px]">
        <header className="mb-6"><NavigationSection /></header>
        <section aria-label="Academy highlights"><DealsAndUpdatesHeroSection /></section>
        <section id="courses" aria-labelledby="courses-heading" className="scroll-mt-6 py-8 md:py-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div><p className="mb-2 text-xs font-medium text-muted-foreground">FEATURED COURSES</p><h2 id="courses-heading" className="text-2xl font-semibold md:text-3xl">Build your next practical skill</h2></div>
            <Button asChild variant="outline"><Link to="/courses">Browse all courses</Link></Button>
          </div>
          <DeferredPublicSection fallback={<CourseCardsLoading />}><ProgressivePublicData fallback={<CourseCardsLoading />}><CourseCatalogSection compact /></ProgressivePublicData></DeferredPublicSection>
        </section>
        <section id="how-it-works" aria-labelledby="learning-heading" className="scroll-mt-6 border-t py-7 md:py-9">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 id="learning-heading" className="text-2xl font-semibold">How learning works</h2><Link to="/how-it-works" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">See the full process</Link></div>
          <ol className="grid gap-5 md:grid-cols-3">
            {[['01','Choose your course','Browse the courses, then sign in with your email.'],['02','Submit payment for review','Follow the payment instructions. An admin reviews your receipt before issuing a code.'],['03','Redeem and start learning','Redeem your code to unlock recorded lessons during your access period.']].map(([number,title,body]) => <li key={number} className="flex items-start gap-3"><span className="pt-1 text-xs text-muted-foreground">{number}</span><div><h3 className="text-base font-medium">{title}</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p></div></li>)}
          </ol>
        </section>
        <SiteFooter />
      </div>
    </main>
  );
}
