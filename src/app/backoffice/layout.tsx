import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "../globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#07070b",
  colorScheme: "dark",
};

// Every admin page waits for the session check, so none can be shown instantly.
export const instant = false;

// Root layout of the admin, separate from the public site's: no navigation, no
// footer, and no visit tracking.
export default function AdminRootLayout({ children }: LayoutProps<"/backoffice">) {
  return (
    <html lang="fr" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="min-h-svh bg-ink font-sans text-fg antialiased">{children}</body>
    </html>
  );
}
