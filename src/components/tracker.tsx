"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { startTracker, type Tracker as TrackerHandle } from "@/lib/tracking/client";

// One tracker for the life of the page load, kept outside React so effects
// that run twice in development do not start a second one.
let tracker: TrackerHandle | undefined;
let currentPath = "";
let landingHref = "";

function report(path: string) {
  currentPath = path;
  if (tracker) return tracker.pageview(path);
  if (landingHref) return; // Already scheduled.

  // Remember the address now: by the time the browser is idle, an in-site
  // navigation may have dropped ?ref= from it.
  landingHref = window.location.href;
  const start = () => {
    tracker = startTracker({
      endpoint: "/api/journal",
      respectAutomation: process.env.NODE_ENV === "production",
      href: landingHref,
    });
    tracker.pageview(currentPath);
  };
  // Wait for the browser to be idle so tracking never competes with the first render.
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(start, { timeout: 2000 });
  else setTimeout(start, 200);
}

// Records page views, clicks on [data-track] elements and time spent on the
// public pages. Renders nothing.
export function Tracker() {
  const pathname = usePathname();
  useEffect(() => report(pathname), [pathname]);
  return null;
}
