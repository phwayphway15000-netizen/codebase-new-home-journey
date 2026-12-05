import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { academyQuery } from "@/lib/public-academy-query";
import { SLIDE_INTERVAL_MS } from "@/lib/carousel-rules";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import heroImg from "@/assets/myanmar-hero-desktop.png.asset.json";
import strategyImg from "@/assets/myanmar-strategy-home-desktop.png.asset.json";
import creationImg from "@/assets/myanmar-creation-home-desktop.png.asset.json";
import { ENROLL_HEADING } from "@/components/academy/EnrollSteps";
import { scrollToSection } from "./scroll";
import { responsiveImage } from "./responsive-images";

const slides = [
  { title: "Find your next opportunity", body: "Course news and confirmed offers will appear here.", image: heroImg.url },
  { title: "AI Marketing Strategy", body: "Build your campaign planning, audience research and practical AI skills.", image: strategyImg.url },
  { title: "AI Content Creation", body: "Explore practical AI tools for content and marketing assets.", image: creationImg.url },
];
const chip =
  "h-auto rounded-[10px] border-hero-chip-border bg-hero-chip p-3 text-sm font-normal leading-[21px] text-hero-foreground hover:bg-hero-chip-hover hover:text-hero-foreground";
const arrow =
  "size-11 shrink-0 rounded-[21px] border border-border bg-background p-0 text-[21px] font-semibold leading-[28.4px] text-hero hover:bg-background/90";

export function DealsAndUpdatesHeroSection() {
  const [active, setActive] = useState(0);
  const [reading, setReading] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reduced, setReduced] = useState(false);
  const { data } = useQuery(academyQuery);
  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(media.matches);
    visibility(); change(); document.addEventListener('visibilitychange', visibility); media.addEventListener('change', change);
    return () => { document.removeEventListener('visibilitychange', visibility); media.removeEventListener('change', change); };
  }, []);
  useEffect(() => {
    if (reading || hidden || reduced) return;
    const timer = setInterval(() => setActive(a => (a + 1) % slides.length), SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [reading, hidden, reduced]);
  const configured = data?.cms.find(s => s.key === `promotion-${active + 1}`);
  const slide = slides[active];
  const image = configured?.image || slide?.image || heroImg.url;
  const responsive = responsiveImage(image);
  const sizes = "(min-width: 1440px) 1352px, (min-width: 768px) calc(100vw - 88px), calc(100vw - 32px)";
  return (
    <div onMouseEnter={() => setReading(true)} onMouseLeave={() => setReading(false)} onFocusCapture={() => setReading(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setReading(false); }} className="relative isolate w-full overflow-hidden bg-hero text-hero-foreground">
      <picture className="absolute inset-0 -z-20 block">
        {responsive && <><source type="image/avif" srcSet={responsive.avif} sizes={sizes} /><source type="image/webp" srcSet={responsive.webp} sizes={sizes} /></>}
        <img alt="" src={image} loading="eager" fetchPriority="high" width={1352} height={460} className={`h-full w-full object-cover md:object-center ${active === 1 ? 'object-[40%_center]' : 'object-[55%_center]'}`} />
      </picture>
      <div aria-hidden="true" className="academy-hero-overlay absolute inset-0 -z-10" />
      <div className="flex min-h-[420px] flex-col justify-between gap-5 p-5 sm:p-8 md:min-h-[410px] md:p-10">
        <div className="flex max-w-2xl flex-col items-start gap-4 md:max-w-[58%] lg:max-w-[54%]">
          <p className="text-xs font-medium text-hero-muted">PRACTICAL AI MARKETING · RECORDED COURSES</p>
          <h1 className="text-3xl font-semibold leading-tight md:text-5xl">Collin AI Marketing Academy</h1>
          <p className="text-base leading-6 text-hero-muted">Build practical skills in campaign planning, audience research and AI content creation, at your own pace.</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="min-h-11 bg-background text-hero hover:bg-background/90"><Link to="/courses">Browse all courses →</Link></Button>
            <Button type="button" variant="outline" onClick={() => scrollToSection("how-it-works")} className={chip}><span lang="my" className="leading-7">{ENROLL_HEADING}</span></Button>
          </div>
          <p className="text-sm leading-6 text-hero-muted">{configured?.title || slide?.title}</p>
        </div>
        <nav aria-label="Deals and updates slides" className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="shrink-0 whitespace-nowrap text-sm leading-[21px] text-hero-muted">0{active + 1} / 03</span>
          <div className="inline-flex shrink-0 items-center">
            {slides.map((s, index) => (
              <Button
                key={s.title}
                type="button"
                aria-label={`Go to slide ${index + 1}`}
                aria-current={active === index ? "true" : undefined}
                onClick={() => setActive(index)}
                variant="ghost"
                className="size-11 min-w-0 shrink-0 rounded-md bg-transparent p-0 hover:bg-transparent"
              ><span aria-hidden="true" className={`h-2.5 rounded-md transition-[width,background-color] motion-reduce:transition-none ${active === index ? "w-6 bg-hero-foreground" : "w-2.5 bg-hero-muted"}`} /></Button>
            ))}
          </div>
          <div className="ml-auto inline-flex shrink-0 items-start gap-2">
            <Button type="button" aria-label="Previous slide" onClick={() => setActive((a) => (a === 0 ? slides.length - 1 : a - 1))} className={arrow}>
              <ChevronLeft />
            </Button>
            <Button type="button" aria-label="Next slide" onClick={() => setActive((a) => (a === slides.length - 1 ? 0 : a + 1))} className={arrow}>
              <ChevronRight />
            </Button>
          </div>
        </nav>
      </div>
    </div>
  );
}
