import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pitch Fuel — Calorie, macro e peso",
  description:
    "Tracker adattivo di calorie, macro, pasti e peso per allenamento ibrido calcio + pesi. Offline-first, dati solo sul dispositivo.",
  applicationName: "Pitch Fuel",
  // iOS "Add to Home Screen": standalone launch with the app name under the
  // generated apple-touch-icon (see apple-icon.tsx). The web app manifest
  // (manifest.ts) covers Android/Chrome installability.
  appleWebApp: {
    capable: true,
    title: "Pitch Fuel",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#059669",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 font-sans text-slate-900">
        {children}
      </body>
    </html>
  );
}
