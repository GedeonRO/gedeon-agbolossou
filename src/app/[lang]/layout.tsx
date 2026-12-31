import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { notFound } from "next/navigation";
import { Footer } from "@/components/footer";
import { MotionProvider } from "@/components/motion";
import { Nav } from "@/components/nav";
import { Tracker } from "@/components/tracker";
import { site } from "@/content/site";
import { getDictionary } from "@/lib/content/cached";
import { hasLocale, locales } from "@/lib/i18n";
import "../globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = await getDictionary(lang);
  return {
    metadataBase: new URL(site.url),
    title: { default: `${site.name} — ${t.meta.role}`, template: `%s — ${site.name}` },
    description: t.meta.description,
    authors: [{ name: site.name, url: site.links.github }],
    alternates: {
      canonical: `/${lang}`,
      languages: { fr: "/fr", en: "/en", "x-default": "/fr" },
    },
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: lang === "fr" ? "fr_FR" : "en_US",
      title: `${site.name} — ${t.meta.role}`,
      description: t.meta.description,
    },
    twitter: { card: "summary_large_image", creator: "@gedeonro" },
  };
}

export const viewport: Viewport = {
  themeColor: "#07070b",
  colorScheme: "dark",
};

export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = await getDictionary(lang);

  return (
    <html
      lang={lang}
      id="top"
      className={`${geist.variable} ${geistMono.variable} ${bricolage.variable} ${instrument.variable}`}
    >
      <body className="min-h-svh overflow-x-clip bg-ink font-sans text-fg antialiased">
        <MotionProvider>
          <a
            href="#main"
            className="fixed top-3 left-3 z-[100] -translate-y-20 rounded-full bg-acid px-4 py-2 text-sm font-medium text-ink focus:translate-y-0"
          >
            {lang === "fr" ? "Aller au contenu" : "Skip to content"}
          </a>
          <Nav lang={lang} t={t.nav} />
          {children}
          <Footer t={t.footer} />
          <Tracker />
          <div className="grain" aria-hidden="true" />
        </MotionProvider>
      </body>
    </html>
  );
}
