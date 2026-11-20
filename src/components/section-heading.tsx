import type { ReactNode } from "react";
import { Reveal } from "./motion";

type SectionHeadingProps = {
  index: string;
  eyebrow: string;
  title: ReactNode;
  intro?: string;
  id?: string;
};

export function SectionHeading({ index, eyebrow, title, intro, id }: SectionHeadingProps) {
  return (
    <Reveal className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end">
      <div>
        <p className="mb-5 flex items-center gap-3 font-mono text-xs tracking-[0.2em] text-dim uppercase">
          <span className="text-acid">{index}</span>
          <span className="h-px w-8 bg-line-strong" />
          {eyebrow}
        </p>
        <h2
          id={id}
          className="font-display text-[clamp(2.25rem,5.5vw,4.5rem)] leading-[0.98] font-semibold tracking-[-0.03em] text-balance"
        >
          {title}
        </h2>
      </div>
      {intro ? <p className="max-w-md text-lg leading-relaxed text-muted lg:justify-self-end">{intro}</p> : null}
    </Reveal>
  );
}
