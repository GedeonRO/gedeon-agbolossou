"use client";

import Image from "next/image";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Project, Shot } from "@/content/projects";
import type { Locale } from "@/lib/i18n";

// Muted loop that only plays while on screen (and never with reduced motion).
// Its poster is a lazy, responsive image laid over the video until it plays,
// rather than the poster attribute, which always fetches the full-size file.
export function AutoplayVideo({ video, label, sizes }: { video: NonNullable<Project["media"]["video"]>; label: string; sizes: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reduce]);

  return (
    <div className="relative">
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        width={video.width}
        height={video.height}
        aria-label={label}
        onPlaying={() => setPlaying(true)}
        className="block h-auto w-full"
      >
        <source src={video.src} type={/\.webm(?:$|[?#])/i.test(video.src) ? "video/webm" : "video/mp4"} />
      </video>
      <Image
        src={video.poster}
        alt=""
        fill
        sizes={sizes}
        className={`object-cover transition-opacity duration-500 ${playing ? "opacity-0" : "opacity-100"}`}
      />
    </div>
  );
}

// Browser or desktop-window chrome around a screen recording or screenshot.
export function Frame({ frame, children }: { frame: Project["media"]["frame"]; children: ReactNode }) {
  const browser = frame.kind === "browser";
  return (
    <div className="overflow-hidden rounded-xl border border-white/12 bg-[#0d0d14] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]">
      <div className="relative flex items-center gap-1.5 border-b border-white/8 bg-white/[0.04] px-3 py-2">
        <span className={`size-2.5 rounded-full ${browser ? "bg-white/20" : "bg-[#ff5f57]"}`} />
        <span className={`size-2.5 rounded-full ${browser ? "bg-white/20" : "bg-[#febc2e]"}`} />
        <span className={`size-2.5 rounded-full ${browser ? "bg-white/20" : "bg-[#28c840]"}`} />
        <span
          className={`absolute left-1/2 max-w-[60%] -translate-x-1/2 truncate font-mono text-[10px] text-white/55 ${
            browser ? "rounded-md bg-white/[0.06] px-6 py-0.5" : ""
          }`}
        >
          {frame.label}
        </span>
      </div>
      {children}
    </div>
  );
}

// The main screen of a project: its recording when there is one, else its cover.
export function Screen({ project, lang, sizes }: { project: Project; lang: Locale; sizes: string }) {
  const { media } = project;
  return (
    <Frame frame={media.frame}>
      {media.video ? (
        <AutoplayVideo video={media.video} label={media.video.alt[lang]} sizes={sizes} />
      ) : media.cover ? (
        <Image
          src={media.cover.src}
          alt={media.cover.alt[lang]}
          width={media.cover.width}
          height={media.cover.height}
          sizes={sizes}
          className="block h-auto w-full"
        />
      ) : null}
    </Frame>
  );
}

export function PhoneShot({ shot, lang, sizes, className = "", preload = false }: { shot: Shot; lang: Locale; sizes: string; className?: string; preload?: boolean }) {
  return (
    <Image
      src={shot.src}
      alt={shot.alt[lang]}
      width={shot.width}
      height={shot.height}
      sizes={sizes}
      preload={preload}
      className={`block h-auto w-full rounded-[1.4rem] border border-white/10 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.85)] ${className}`}
    />
  );
}
