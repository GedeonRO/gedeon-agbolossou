"use client";

import { useRef, type CSSProperties, type HTMLAttributes } from "react";

type SpotlightProps = HTMLAttributes<HTMLDivElement> & { glow?: string };

// A surface whose border and background light up under the pointer.
export function Spotlight({ glow, className = "", style, children, ...props }: SpotlightProps) {
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={ref}
      onPointerMove={(event) => {
        const el = ref.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        el.style.setProperty("--x", `${event.clientX - rect.left}px`);
        el.style.setProperty("--y", `${event.clientY - rect.top}px`);
      }}
      className={`spotlight ${className}`}
      style={{ ...(glow ? { "--glow": glow } : null), ...style } as CSSProperties}
      {...props}
    >
      {children}
    </div>
  );
}
