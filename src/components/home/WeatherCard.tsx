"use client";

import { Cloud, CloudRain, Sun, Snowflake, Wind } from "lucide-react";
import { useEffect, useState } from "react";
import { useProfile } from "@/lib/store";
import type { DailyWeather } from "@/lib/weather";

function iconFor(code: number) {
  if ([0, 1].includes(code)) return Sun;
  if ([2, 3, 45, 48].includes(code)) return Cloud;
  if ([71, 73, 75].includes(code)) return Snowflake;
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82, 95].includes(code)) return CloudRain;
  return Wind;
}

export function WeatherCard() {
  const { profile } = useProfile();
  const [weather, setWeather] = useState<DailyWeather | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      try {
        const res = await fetch(`/api/weather?city=${encodeURIComponent(profile.city || "Barcelona")}`);
        if (!res.ok) return;
        const json = (await res.json()) as DailyWeather;
        if (!cancelled) setWeather(json);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [profile.city]);

  const Icon = iconFor(weather?.code ?? 2);

  return (
    <div className="card flex items-center gap-4 p-4">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
        <Icon className="h-7 w-7" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs uppercase tracking-widest text-neutral-500">Weather · {profile.city || "—"}</p>
        {loading && !weather ? (
          <p className="mt-1 h-5 w-2/3 animate-pulse rounded bg-neutral-200" />
        ) : weather ? (
          <>
            <p className="text-lg font-semibold leading-tight">
              {weather.tempC}°C · {weather.summary}
            </p>
            <p className="text-xs text-neutral-500">
              {weather.tempMin}° / {weather.tempMax}° · rain {weather.precipProb}% · wind {weather.windKph} km/h
            </p>
          </>
        ) : (
          <p className="text-sm text-neutral-500">Weather unavailable</p>
        )}
      </div>
    </div>
  );
}
