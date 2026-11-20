const rows = [
  ["TypeScript", "React Native", "Next.js", "AdonisJS", "PostgreSQL", "Tailwind CSS", "Fastify", "Prisma"],
  ["Stripe", "Mobile money", "Electron", "Python", "Groq", "Supabase", "WebSockets", "Zustand"],
];

export function Marquee() {
  return (
    <div aria-hidden="true" className="overflow-x-clip py-4">
      <div className="relative -rotate-1 border-y border-line bg-ink-2 py-5 select-none">
        {rows.map((items, row) => (
          <div
            key={row}
            className="flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]"
          >
            {/* Two copies side by side; shifting by half loops seamlessly. */}
            <div
              className={`flex w-max shrink-0 animate-marquee items-center hover:[animation-play-state:paused] ${
                row % 2 ? "[animation-direction:reverse]" : ""
              }`}
            >
              {[...items, ...items].map((item, i) => (
                <span key={`${item}-${i}`} className="flex items-center">
                  <span
                    className={`px-6 font-display text-[clamp(1.75rem,4vw,3.25rem)] leading-tight font-semibold tracking-tight ${
                      (i + row) % 2 ? "text-transparent [-webkit-text-stroke:1px_var(--color-line-strong)]" : "text-fg/90"
                    }`}
                  >
                    {item}
                  </span>
                  <span className="text-xl text-acid">✦</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
