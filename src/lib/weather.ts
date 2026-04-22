export interface DailyWeather {
  city: string;
  tempC: number;
  tempMin: number;
  tempMax: number;
  code: number;
  summary: string;
  precipProb: number;
  windKph: number;
  uvIndex?: number;
}

const cityCoords: Record<string, { lat: number; lon: number }> = {
  barcelona: { lat: 41.3851, lon: 2.1734 },
  madrid: { lat: 40.4168, lon: -3.7038 },
  paris: { lat: 48.8566, lon: 2.3522 },
  london: { lat: 51.5072, lon: -0.1276 },
  berlin: { lat: 52.52, lon: 13.405 },
  "new york": { lat: 40.7128, lon: -74.006 },
};

const weatherCodeSummary: Record<number, string> = {
  0: "Clear",
  1: "Mostly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Foggy",
  48: "Foggy",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  80: "Showers",
  81: "Showers",
  82: "Heavy showers",
  95: "Thunderstorm",
};

export async function geocode(city: string): Promise<{ lat: number; lon: number } | null> {
  const k = city.trim().toLowerCase();
  if (cityCoords[k]) return cityCoords[k];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en`;
  const res = await fetch(url, { next: { revalidate: 86400 } });
  if (!res.ok) return null;
  const json = (await res.json()) as { results?: Array<{ latitude: number; longitude: number }> };
  const r = json.results?.[0];
  return r ? { lat: r.latitude, lon: r.longitude } : null;
}

export async function fetchWeather(city: string): Promise<DailyWeather | null> {
  const coords = await geocode(city);
  if (!coords) return null;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,weather_code,precipitation_probability,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,uv_index_max&timezone=auto`;
  const res = await fetch(url, { next: { revalidate: 1800 } });
  if (!res.ok) return null;
  const j = (await res.json()) as {
    current: { temperature_2m: number; weather_code: number; precipitation_probability: number; wind_speed_10m: number };
    daily: { temperature_2m_max: number[]; temperature_2m_min: number[]; uv_index_max?: number[] };
  };
  return {
    city,
    tempC: Math.round(j.current.temperature_2m),
    tempMin: Math.round(j.daily.temperature_2m_min[0]),
    tempMax: Math.round(j.daily.temperature_2m_max[0]),
    code: j.current.weather_code,
    summary: weatherCodeSummary[j.current.weather_code] ?? "—",
    precipProb: j.current.precipitation_probability,
    windKph: Math.round(j.current.wind_speed_10m),
    uvIndex: j.daily.uv_index_max?.[0],
  };
}
