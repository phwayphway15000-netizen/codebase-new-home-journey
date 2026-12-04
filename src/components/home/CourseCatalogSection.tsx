import { courseImageSrc } from '@/lib/course-image';
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSuspenseQuery } from "@tanstack/react-query";
import { academyQuery } from "@/lib/public-academy-query";
import { courses as courseImages, featuredCourses } from "./courses";
import { responsiveImage } from "./responsive-images";
import { BookOpen } from "lucide-react";
import { priceLine } from "@/lib/enrollment-contact";

const dark = "h-auto rounded-[10px] border border-ink bg-ink p-3 text-sm font-normal leading-[21px] text-primary-foreground hover:bg-ink";

export function CourseCatalogSection({ query = "", selectedFilter = "All courses", onReset, compact = false }: { query?: string; selectedFilter?: string; onReset?: () => void; compact?: boolean }) {
  const { data } = useSuspenseQuery(academyQuery);
  const q = query.trim().toLowerCase();
  const available = compact ? featuredCourses(data.courses) : data.courses;
  const visible = available.filter(c => (selectedFilter === 'All courses' || c.category === selectedFilter) && (!q || [c.title, c.description, c.category, courseImages.find(i => i.title === c.title)?.topics ?? ''].join(' ').toLowerCase().includes(q))).map((c, index) => ({ ...c, number: `COURSE ${String(index + 1).padStart(2, '0')}`, image: courseImageSrc(c.thumbnail, courseImages.find(i => i.title === c.title)?.image), titleClassName: courseImages.find(i => i.title === c.title)?.titleClassName || 'text-2xl leading-8' }));
  if (compact && visible.length === 0) return null;
  if (visible.length === 0) {
    return (
      <div className="flex w-full flex-col items-start gap-3 rounded-2xl border border-border bg-surface p-[22px]">
        <p className="text-[19px] font-medium leading-[28.5px] text-ink">No courses match your search.</p>
        <p className="text-sm leading-[21px] text-muted-foreground">Try a different name or topic, or show all courses.</p>
        <Button type="button" onClick={onReset} className={dark}>Show all courses</Button>
      </div>
    );
  }
  return (
    <div className={`grid w-full grid-cols-1 items-start gap-[18px] ${compact ? 'md:grid-cols-2' : 'lg:grid-cols-2'}`}>
      {visible.map((c) => (
        <Card key={c.id} className={`w-full overflow-hidden border border-border bg-background shadow-none ${compact ? "rounded-lg" : "rounded-2xl"}`}>
          <CardContent className={`flex flex-col items-start ${compact ? "gap-3 p-4" : "gap-4 p-[22px]"}`}>
            {c.image ? <picture className="block w-full">
              {responsiveImage(c.image) && <>
                <source type="image/avif" srcSet={responsiveImage(c.image)?.avif} sizes={compact ? "(min-width: 1280px) 564px, (min-width: 768px) calc((100vw - 170px) / 2), calc(100vw - 82px)" : "(min-width: 1440px) 623px, (min-width: 1024px) calc((100vw - 198px) / 2), (min-width: 768px) calc(100vw - 132px), calc(100vw - 92px)"} />
                <source type="image/webp" srcSet={responsiveImage(c.image)?.webp} sizes={compact ? "(min-width: 1280px) 564px, (min-width: 768px) calc((100vw - 170px) / 2), calc(100vw - 82px)" : "(min-width: 1440px) 623px, (min-width: 1024px) calc((100vw - 198px) / 2), (min-width: 768px) calc(100vw - 132px), calc(100vw - 92px)"} />
              </>}
              <img src={c.image} alt={`${c.title} course`} loading="lazy" decoding="async" width={623} height={222} className="aspect-[623/222] w-full rounded-xl bg-surface object-cover object-center" />
            </picture> : <div role="img" aria-label={`${c.title} course image unavailable`} className="flex aspect-[623/222] w-full items-center justify-center rounded-lg bg-surface text-muted-foreground"><BookOpen aria-hidden="true" className="size-8" /></div>}
            <header className={compact ? "flex w-full flex-col items-start gap-1" : "flex w-full flex-col items-start gap-[15px] rounded-[13px] bg-surface p-[22px]"}>
              <p className="text-[13px] leading-[19.5px] text-muted-foreground">{c.number}</p>
              {compact ? <h3 className="text-xl font-semibold leading-7 text-ink">{c.title}</h3> : <h2 className={`font-semibold text-ink ${c.titleClassName}`}>{c.title}</h2>}
              {!compact && <p className="text-sm leading-[21px] text-muted-foreground">RECORDED VIDEO · 1–2 HOURS</p>}
            </header>
            <p className="w-full text-sm leading-[21px] text-muted-foreground">{c.description}</p>
            {priceLine(c) && <p className="w-full text-base font-semibold leading-6 text-ink">{priceLine(c)}</p>}
            {!compact && <dl className="flex w-full items-start gap-3.5 text-[13px] leading-[19.5px] text-muted-foreground">
              <div className="w-[120px]"><dt className="sr-only">Format</dt><dd>Self-paced</dd></div>
              <div className="w-[181px]"><dt className="sr-only">Access</dt><dd>Limited-term access</dd></div>
            </dl>}
            <Button
              asChild
              className={`w-[157px] ${dark}`}
            >
              <Link to="/courses/$slug" params={{ slug: c.slug }}>View course</Link>
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
