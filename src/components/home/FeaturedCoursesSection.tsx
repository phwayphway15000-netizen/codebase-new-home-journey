import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { academyQuery } from '@/lib/public-academy-query';
import { featuredCourses } from './courses';
import { CourseCatalogSection } from './CourseCatalogSection';

export function FeaturedCoursesSection() {
  const { data } = useSuspenseQuery(academyQuery);
  if (!featuredCourses(data.courses).length) return null;
  return <section id="courses" aria-labelledby="courses-heading" className="scroll-mt-6 py-8 md:py-10">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><p className="mb-2 text-xs font-medium text-muted-foreground">FEATURED COURSES</p><h2 id="courses-heading" className="text-2xl font-semibold md:text-3xl">Build your next practical skill</h2></div>
      <Button asChild variant="outline"><Link to="/courses">Browse all courses</Link></Button>
    </div>
    <CourseCatalogSection compact />
  </section>;
}