// The periods the admin can show. Days are UTC days.

export const PERIODS = ["today", "7d", "30d", "all"] as const;
export type Period = (typeof PERIODS)[number];

// `from` is null for "all time". `bucket` is the step of the visits chart.
export type PeriodRange = { from: Date | null; to: Date; bucket: "hour" | "day" };

const DAY_MS = 24 * 60 * 60 * 1000;
// "7d" is today and the six days before it.
const DAYS_BACK = { today: 0, "7d": 6, "30d": 29 } as const;

export function parsePeriod(value: string | string[] | undefined): Period {
  return PERIODS.find((period) => period === value) ?? "7d";
}

export function periodRange(period: Period, now: Date): PeriodRange {
  if (period === "all") return { from: null, to: now, bucket: "day" };
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return {
    from: new Date(today - DAYS_BACK[period] * DAY_MS),
    to: now,
    bucket: period === "today" ? "hour" : "day",
  };
}
