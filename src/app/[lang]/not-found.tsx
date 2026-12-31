import Link from "next/link";
import { lang } from "next/root-params";
import { ArrowLeft } from "@/components/icons";
import { dictionary } from "@/content/dictionary";
import { defaultLocale, hasLocale } from "@/lib/i18n";

export default async function NotFound() {
  // Undefined under the admin's root layout, which has no language.
  const current = (await lang()) ?? "";
  const locale = hasLocale(current) ? current : defaultLocale;
  const t = dictionary[locale].notFound;

  return (
    <main id="main" className="relative isolate grid min-h-svh place-items-center overflow-hidden px-4 text-center">
      <div aria-hidden="true" className="grid-lines absolute inset-0 -z-10" />
      <div>
        <p className="text-gradient font-display text-[clamp(6rem,22vw,14rem)] leading-none font-semibold tracking-[-0.06em]">
          404
        </p>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">{t.title}</h1>
        <p className="mt-3 text-muted">{t.body}</p>
        <Link
          href={`/${locale}`}
          className="group mt-10 inline-flex items-center gap-2 rounded-full bg-fg px-6 py-3 font-medium text-ink transition-transform hover:scale-[1.03]"
        >
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
          {t.back}
        </Link>
      </div>
    </main>
  );
}
