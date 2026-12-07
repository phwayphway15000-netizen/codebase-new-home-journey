import { Button } from "@/components/ui/button";
import { AccountButton } from "./AccountButton";
import { Link } from "@tanstack/react-router";
import logo from "@/assets/academy-logo.svg.asset.json";
import { NotificationBell } from '@/components/academy/NotificationBell';
import { useQueryClient } from '@tanstack/react-query';
import { prefetchAcademy } from '@/lib/public-academy-query';

const items = [["Home", "/"], ["All courses", "/courses"], ["How it works", "/how-it-works"], ["About", "/about"]] as const;

export function NavigationSection() {
  const cache = useQueryClient();
  return (
    <nav aria-label="Primary navigation" className="flex w-full min-w-0 flex-wrap items-center gap-4">
      <Link to="/" aria-label="Collin AI Marketing Academy home" className="flex min-h-11 flex-1 basis-[350px] items-center text-[19px] font-medium leading-[28.5px] text-ink">
        <img src={logo.url} alt="" aria-hidden="true" width={32} height={32} className="size-8 shrink-0 object-contain" />
        <span className="ml-2">COLLIN AI MARKETING ACADEMY</span>
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        {items.map(([label, target]) => (
          <Button
            key={label}
            asChild
            variant="ghost"
            className="h-auto min-h-11 whitespace-nowrap px-0 py-0 text-sm font-normal leading-[21px] text-muted-foreground hover:bg-transparent hover:text-ink"
          >
            <Link to={target} preload="intent" onMouseEnter={() => { if (target === '/courses') prefetchAcademy(cache); }} onFocus={() => { if (target === '/courses') prefetchAcademy(cache); }}>{label}</Link>
          </Button>
        ))}
      </div>
      <NotificationBell />
      <AccountButton />
    </nav>
  );
}
