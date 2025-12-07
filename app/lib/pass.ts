import fs from "fs";

const TZ = "America/New_York";
const MS_PER_DAY = 1000 * 60 * 60 * 24;

type PassData = {
  startDate: string; // YYYY-MM-DD
  names: string[];
};

function loadPassData(): PassData | null {
  // 1) Prefer environment variable (server-side). Keep JSON compact.
  const env = process.env.PASS_NAMES_JSON;
  if (env) {
    try {
      const parsed = JSON.parse(env) as PassData;
      if (parsed && Array.isArray(parsed.names) && parsed.startDate) return parsed;
    } catch (e) {
      // ignore and fallthrough
    }
  }

  // 2) Fallback to secrets file in server environment
  try {
    const raw = fs.readFileSync("./secrets/pass-names.json", "utf8");
    const parsed = JSON.parse(raw) as PassData;
    if (parsed && Array.isArray(parsed.names) && parsed.startDate) return parsed;
  } catch (e) {
    // no file or parse error
  }

  return null;
}

function ymdFromDateInTZ(d: Date, timeZone = TZ): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  // en-CA gives YYYY-MM-DD format
  return fmt.format(d);
}

function daysBetweenYMD(aYmd: string, bYmd: string): number {
  // treat dates as UTC dates (day counts) — this is timezone-agnostic because
  // we're comparing calendar days (YYYY-MM-DD)
  const [ay, am, ad] = aYmd.split("-").map((s) => parseInt(s, 10));
  const [by, bm, bd] = bYmd.split("-").map((s) => parseInt(s, 10));
  const aUtc = Date.UTC(ay, am - 1, ad);
  const bUtc = Date.UTC(by, bm - 1, bd);
  return Math.floor((bUtc - aUtc) / MS_PER_DAY);
}

export function getRotationForDate(options?: {
  // optional override: date to evaluate (uses now if omitted)
  date?: Date;
  // timezone used to decide when the day changes
  timeZone?: string;
  // optional override for start date
  startDateYmd?: string;
  // optional override for day window size for upcoming
  upcomingDays?: number;
}) {
  const pass = loadPassData();

  const timeZone = options?.timeZone ?? TZ;
  const now = options?.date ?? new Date();
  const todayYmd = ymdFromDateInTZ(now, timeZone);

  const startDateYmd = options?.startDateYmd ?? pass?.startDate ?? "2025-12-06";

  const names = pass?.names ?? [];

  if (!names.length) {
    return {
      started: false,
      startDateYmd,
      todayYmd,
      namesCount: 0,
      todayName: null,
      upcoming: [],
    };
  }

  const diffDays = daysBetweenYMD(startDateYmd, todayYmd);
  if (diffDays < 0) {
    return {
      started: false,
      startDateYmd,
      todayYmd,
      namesCount: names.length,
      todayName: null,
      upcoming: [],
    };
  }

  const idx = diffDays % names.length;
  const todayName = names[idx];

  const upcomingDays = options?.upcomingDays ?? 7;
  const upcoming: { ymd: string; display: string; name: string }[] = [];

  for (let i = 1; i <= upcomingDays; i++) {
    // compute next day's YMD by adding i days from "now" so we don't accidentally
    // slip back into today's date when converting timezones.
    const dayDate = new Date(now.getTime() + i * MS_PER_DAY);
    const ymd = ymdFromDateInTZ(dayDate, timeZone);
    // determine name index for that day
    const dayOffset = daysBetweenYMD(startDateYmd, ymd);
    if (dayOffset < 0) continue;
    const dayIdx = dayOffset % names.length;
    upcoming.push({
      ymd,
      display: new Intl.DateTimeFormat(undefined, {
        timeZone,
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(dayDate),
      name: names[dayIdx],
    });
  }

  return {
    started: true,
    startDateYmd,
    todayYmd,
    namesCount: names.length,
    todayName,
    todayIndex: idx,
    upcoming,
  };
}
