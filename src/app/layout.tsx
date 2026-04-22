import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BottomNav } from "@/components/layout/BottomNav";
import { IPhoneFrame } from "@/components/layout/IPhoneFrame";
import { TourProvider } from "@/components/tour/TourProvider";

export const metadata: Metadata = {
  title: "Vinted Outfit Match — AI Stylist",
  description:
    "AI-powered wardrobe and styling assistant. Upload your clothes, discover outfits, and shop second-hand with a multi-agent stylist.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Outfit Match",
  },
  icons: {
    icon: [
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#058d89",
  viewportFit: "cover",
};

/**
 * App shell — flex column that fills the visible viewport ( `100dvh` so the
 * iOS/Android URL bar can collapse without pushing the nav off-screen ).
 * `<main>` is the only scrollable area; `<BottomNav>` is a natural flex child
 * at the bottom, pinned without `position: fixed` hacks. The iPhone frame on
 * desktop inherits the same layout via its own `.iphone-screen` container.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <TourProvider>
          <IPhoneFrame>
            <div className="app-shell">
              <main className="app-main">{children}</main>
              <BottomNav />
            </div>
          </IPhoneFrame>
        </TourProvider>
      </body>
    </html>
  );
}
