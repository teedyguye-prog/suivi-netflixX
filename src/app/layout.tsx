import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
// Polices auto-hébergées (npm) : le build ne dépend plus de Google Fonts,
// donc il fonctionne partout (Vercel, Netlify, hors-ligne).
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "NETFLIX BUSINESS MANAGER • Gestion Abonnements Sénégal",
  description:
    "Plateforme SaaS professionnelle de gestion des ventes d'abonnements Netflix au Sénégal (FCFA), suivi des échéances, comptabilité et rappels WhatsApp.",
  applicationName: "NETFLIX BUSINESS MANAGER",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Netflix Manager",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#07080b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className="dark">
      <body className="min-h-screen bg-[#07080b] font-sans text-zinc-100 antialiased selection:bg-[#E50914]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
