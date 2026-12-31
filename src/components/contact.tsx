"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { Dictionary } from "@/content/dictionary";
import type { Locale } from "@/lib/i18n";
import { site } from "@/content/site";
import { ArrowUpRight, Check, Copy, Download, GitHub, LinkedIn, Mail, XLogo } from "./icons";
import { Reveal } from "./motion";

export function Contact({ lang, t, cvLabel }: { lang: Locale; t: Dictionary["contact"]; cvLabel: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked (insecure origin, permissions); the mailto link still works.
    }
  };

  const socials = [
    { href: site.links.github, label: "GitHub", Icon: GitHub },
    { href: site.links.linkedin, label: "LinkedIn", Icon: LinkedIn },
    { href: site.links.x, label: "X", Icon: XLogo },
  ].filter((social) => social.href);

  return (
    <section id="contact" aria-labelledby="contact-title" className="relative isolate overflow-hidden py-32 sm:py-44">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="absolute top-1/2 left-1/2 size-[70vmax] -translate-x-1/2 -translate-y-1/2 animate-aurora rounded-full bg-[radial-gradient(circle,rgb(139_123_255/0.22),rgb(77_226_240/0.08)_40%,transparent_65%)]" />
        <div className="grid-lines absolute inset-0" />
      </div>

      <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
        <Reveal>
          <p className="mb-6 font-mono text-xs tracking-[0.2em] text-dim uppercase">
            <span className="text-acid">05</span> — {t.eyebrow}
          </p>
          <h2
            id="contact-title"
            className="mx-auto max-w-4xl font-display text-[clamp(2.75rem,8vw,7rem)] leading-[0.92] font-semibold tracking-[-0.045em] text-balance"
          >
            {t.titleBefore}{" "}
            <span className="text-gradient pr-[0.06em] font-serif font-normal tracking-[-0.02em] italic">{t.titleAccent}</span>
          </h2>
          <p className="mx-auto mt-8 max-w-xl text-lg leading-relaxed text-muted">{t.body}</p>
        </Reveal>

        <Reveal delay={0.15} className="mt-12 flex flex-col items-center gap-4">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={`mailto:${site.email}`}
              data-track="email_open"
              className="group flex items-center gap-3 rounded-full bg-fg py-2 pr-6 pl-2 text-ink transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <span className="grid size-11 place-items-center rounded-full bg-ink text-lg text-acid transition-transform duration-500 group-hover:-rotate-12">
                <Mail />
              </span>
              <span className="font-display text-lg font-semibold tracking-tight sm:text-xl">{site.email}</span>
            </a>
            <button
              type="button"
              onClick={copy}
              data-track="email_copy"
              className="relative grid size-[3.75rem] place-items-center rounded-full border border-line-strong text-lg transition-colors hover:bg-white/5"
              aria-label={copied ? t.copied : t.copy}
              title={t.copy}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={copied ? "check" : "copy"}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className={copied ? "text-acid" : ""}
                >
                  {copied ? <Check /> : <Copy />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
          <p role="status" className="h-5 font-mono text-xs text-acid">
            {copied ? t.copied : ""}
          </p>

          <ul className="flex flex-wrap justify-center gap-3">
            {socials.map(({ href, label, Icon }) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  data-track="social_click"
                  data-track-network={label.toLowerCase()}
                  className="group flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:border-line-strong hover:text-fg"
                >
                  <Icon className="size-4" />
                  {label}
                  <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:rotate-45" />
                </a>
              </li>
            ))}
            <li>
              <a
                href={site.cv[lang]}
                download
                data-track="cv_download"
                data-track-lang={lang}
                data-track-place="contact"
                className="group flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:border-line-strong hover:text-fg"
              >
                <Download className="size-4 transition-transform duration-300 group-hover:translate-y-0.5" />
                {cvLabel}
              </a>
            </li>
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
