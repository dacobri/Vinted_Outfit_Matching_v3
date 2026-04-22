import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(value: number, currency = "EUR"): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function imageUrl(id: string | number): string {
  const base = process.env.NEXT_PUBLIC_IMAGE_CDN ?? "https://res.cloudinary.com/dalaxsevq/image/upload/vinted";
  return `${base}/${id}.jpg`;
}

export function truncate(text: string, n = 80): string {
  if (!text) return "";
  return text.length > n ? text.slice(0, n - 1) + "…" : text;
}
