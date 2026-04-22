"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowRight, Sparkles, Shirt, Wand2 } from "lucide-react";

export default function WelcomePage() {
  const router = useRouter();

  function begin() {
    try {
      window.localStorage.setItem("voma3:visited", "1");
      window.sessionStorage.setItem("voma3:just-entered", "1");
    } catch {
      /* ignore — storage may be disabled */
    }
    router.replace("/");
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-brand-50 to-white px-6 pt-[calc(var(--safe-top)+48px)] pb-[calc(var(--safe-bottom)+32px)]">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <div className="flex flex-col items-center">
          <Image
            src="/icon-512.png"
            alt="Outfit Match"
            width={96}
            height={96}
            className="rounded-3xl shadow-lg"
            priority
          />
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-brand-700">
            Outfit Match V3
          </p>
          <h1 className="mt-2 text-center text-3xl font-semibold leading-tight text-neutral-900">
            Welcome to Vinted Outfit Matching
          </h1>
          <p className="mt-3 text-center text-sm leading-relaxed text-neutral-600">
            Your wardrobe, the Vinted catalog, and a multi-agent AI stylist — in one mobile-first app.
          </p>
        </div>

        <ul className="mt-8 space-y-3">
          <FeatureLine
            icon={<Shirt className="h-4 w-4" />}
            title="Digitise your closet"
            sub="Upload a photo — on-device background removal and Claude Vision tag every garment for you."
          />
          <FeatureLine
            icon={<Wand2 className="h-4 w-4" />}
            title="Ask the stylist crew"
            sub="A 3-agent Claude crew (stylist · trend scout · budget) retrieves from 44K catalog items."
          />
          <FeatureLine
            icon={<Sparkles className="h-4 w-4" />}
            title="See it on you"
            sub="Virtual try-on, outfit scoring, weekly scheduling, and a guided tour to show the rest."
          />
        </ul>

        <div className="mt-auto pt-8">
          <button
            type="button"
            onClick={begin}
            className="btn btn-primary w-full !py-3 text-base"
          >
            Let&rsquo;s get started
            <ArrowRight className="h-4 w-4" />
          </button>
          <p className="mt-3 text-center text-[11px] text-neutral-400">
            ESADE · PDAI · 2026
          </p>
        </div>
      </div>
    </div>
  );
}

function FeatureLine({
  icon,
  title,
  sub,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <li className="flex items-start gap-3 rounded-2xl bg-white/80 p-3 shadow-sm ring-1 ring-black/5 backdrop-blur">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
        {icon}
      </span>
      <div>
        <p className="text-sm font-semibold text-neutral-900">{title}</p>
        <p className="mt-0.5 text-xs leading-snug text-neutral-600">{sub}</p>
      </div>
    </li>
  );
}
