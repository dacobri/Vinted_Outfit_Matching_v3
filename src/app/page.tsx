import Link from "next/link";
import { Shirt, Search, MessageCircle, Calendar, Sparkles, Heart } from "lucide-react";
import { HomeStats } from "@/components/home/HomeStats";
import { WeatherCard } from "@/components/home/WeatherCard";
import { TodayCard } from "@/components/home/TodayCard";
import { TourLauncher } from "@/components/tour/TourLauncher";
import { FirstVisitRedirect } from "@/components/tour/FirstVisitRedirect";
import { AutoStartTour } from "@/components/tour/AutoStartTour";

export default function HomePage() {
  return (
    <div className="px-4 pt-[calc(var(--safe-top)+12px)]">
      <FirstVisitRedirect />
      <AutoStartTour />

      <header className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-neutral-500">Outfit Match</p>
          <h1 className="text-xl font-semibold">Today&rsquo;s briefing</h1>
        </div>
        <TourLauncher />
      </header>

      <WeatherCard />
      <HomeStats />

      <section className="mt-3 grid grid-cols-2 gap-2">
        <QuickCard href="/catalog" icon={<Search className="h-5 w-5" />} label="Browse catalog" hint="44K items · match & shop" />
        <QuickCard href="/wardrobe" icon={<Shirt className="h-5 w-5" />} label="My closet" hint="Upload · match · outfits" />
        <QuickCard href="/assistant" icon={<MessageCircle className="h-5 w-5" />} label="Ask stylist" hint="Multi-agent" />
        <QuickCard href="/wishlist" icon={<Heart className="h-5 w-5" />} label="Wishlist" hint="Saved pieces" />
        <QuickCard href="/tryon" icon={<Sparkles className="h-5 w-5" />} label="Virtual try-on" hint="On-model preview" />
        <QuickCard href="/calendar" icon={<Calendar className="h-5 w-5" />} label="Schedule" hint="Weekly plan" />
      </section>

      <TodayCard />
    </div>
  );
}

function QuickCard({
  href,
  icon,
  label,
  hint,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <Link href={href} className="card flex items-center gap-2.5 p-2.5 active:scale-[.98]">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700">{icon}</span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold leading-tight">{label}</p>
        <p className="truncate text-[11px] text-neutral-500">{hint}</p>
      </div>
    </Link>
  );
}
