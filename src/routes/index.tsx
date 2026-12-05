import { SiteFooter } from "@/components/academy/SiteFooter";
import { createFileRoute, Link } from "@tanstack/react-router";
import { NavigationSection } from "@/components/home/NavigationSection";
import { DealsAndUpdatesHeroSection } from "@/components/home/DealsAndUpdatesHeroSection";
import { lazy } from 'react';
import { DeferredPublicSection } from '@/components/home/DeferredPublicSection';
import { Button } from '@/components/ui/button';
import { ENROLL_HEADING, EnrollSteps, SameEmailNote } from '@/components/academy/EnrollSteps';
import { prefetchAcademy } from "@/lib/public-academy-query";
import { CourseCardsLoading, ProgressivePublicData, PublicPagePending } from '@/components/academy/PublicLoading';
const description =
  "Practical AI marketing courses: AI Marketing Strategy and AI Content Creation. Self-paced recorded lessons with limited-term access.";
const FeaturedCoursesSection = lazy(() => import('@/components/home/FeaturedCoursesSection').then(m => ({ default: m.FeaturedCoursesSection })));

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
        <DeferredPublicSection fallback={<div className="py-8 md:py-10"><CourseCardsLoading /></div>}><ProgressivePublicData fallback={<div className="py-8 md:py-10"><CourseCardsLoading /></div>}><FeaturedCoursesSection /></ProgressivePublicData></DeferredPublicSection>
        <section id="how-it-works" aria-labelledby="learning-heading" lang="my" className="scroll-mt-6 border-t py-7 md:py-9">
          <h2 id="learning-heading" className="mb-5 text-2xl font-semibold leading-[1.6]">{ENROLL_HEADING}</h2>
          <EnrollSteps />
          <SameEmailNote className="mt-5" />
          <div className="mt-5 flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:items-center">
            <Button asChild className="h-auto min-h-12 px-5 py-2 text-[15px] leading-7"><Link to="/courses">သင်တန်းများ ကြည့်ရန် →</Link></Button>
            <Link to="/how-it-works" className="inline-flex min-h-11 items-center text-[15px] leading-7 underline underline-offset-4">အသေးစိတ် ကြည့်ရန်</Link>
          </div>
        </section>
        <SiteFooter />
      </div>
    </main>
  );
}
