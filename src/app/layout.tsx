import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Carte interactive — GTA VI (Leonida)",
  description:
    "Carte interactive de Leonida : bâtiments et lieux de Grand Theft Auto VI, avec leur équivalent réel. Projet personnel, données gtadb.org (CC BY 4.0).",
  applicationName: "GTA Map",
  appleWebApp: {
    capable: true,
    title: "GTA Map",
    statusBarStyle: "black-translucent",
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0b1220",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
