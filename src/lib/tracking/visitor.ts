import { createHmac } from "node:crypto";

// The day a fingerprint is valid for, in UTC: "2026-12-30".
export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

// An anonymous fingerprint for one visitor on one day. The IP address goes in
// and never comes out: only this keyed hash is stored, and it changes at
// midnight UTC, so the same person cannot be followed from one day to the next.
export function visitorHash(input: { secret: string; day: string; ip: string; userAgent: string }): string {
  return createHmac("sha256", input.secret).update(`${input.day}\n${input.ip}\n${input.userAgent}`).digest("hex");
}
