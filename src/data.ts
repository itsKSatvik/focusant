export type Platform = "Codeforces" | "AtCoder";
export type Site = Platform | "CodeChef";
export type Problem = {
  id: string;
  name: string;
  rating: number | null;
  tags: string[];
  url: string;
  contest: string;
};
export type Submission = {
  id: number;
  problem: string;
  time: number;
  verdict: string;
  official: boolean;
};
export type Activity = { problems: Problem[]; submissions: Submission[] };
export type Round = {
  contest: string;
  name: string;
  time: number;
  start?: number;
  rank: number;
  old: number | null;
  rating: number | null;
};
export type Event = {
  platform: Site;
  id: string;
  name: string;
  start: number;
  duration: number;
  url: string;
  rated: string;
};
type Feed<T> = {
  data: T | null;
  updated: number | null;
  error: string | null;
  owner: string;
};
export type Snapshot = {
  version: number;
  config: {
    codeforces: string;
    atcoder: string;
    timeZone: string;
    targetFloor: number;
  };
  sources: {
    cfProfile: Feed<{
      rating: number | null;
      peak: number | null;
      rank: string | null;
      history: Round[];
    }>;
    cfActivity: Feed<Activity>;
    catalog: Feed<Problem[]>;
    acProfile: Feed<Round[]>;
    acActivity: Feed<Activity>;
    cfEvents: Feed<Event[]>;
    acEvents: Feed<Event[]>;
    ccEvents: Feed<Event[]>;
  };
};
export type RecordItem = Problem & {
  platform: Platform;
  logs: Submission[];
  accepted?: number;
  first: boolean;
  key: string;
};
export type Marks = Record<string, string>;
export const title = (s: string) =>
  ({
    dp: "Dynamic programming",
    dfs: "DFS",
    math: "Math",
    "dfs and similar": "DFS and similar",
  })[s] || s[0]?.toUpperCase() + s.slice(1);
export const ok = (v: string) => v === "OK" || v === "AC";
export const num = (n: number) => n.toLocaleString("en-IN");
export const now = () => Math.floor(Date.now() / 1000);
export const dateLabel = (
  t: number,
  zone: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: zone, ...options }).format(
    t * 1000,
  );
const dayFormatters = new Map<string, Intl.DateTimeFormat>();
export function dayKey(t: number, zone: string) {
  let fmt = dayFormatters.get(zone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dayFormatters.set(zone, fmt);
  }
  const parts = fmt.formatToParts(t * 1000);
  return ["year", "month", "day"]
    .map((type) => parts.find((p) => p.type === type)!.value)
    .join("-");
}
export const shiftDay = (key: string, n: number) =>
  new Date(Date.parse(key + "T00:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
export function records(s: Snapshot): RecordItem[] {
  const catalog = new Map((s.sources.catalog.data || []).map((p) => [p.id, p]));
  const result: RecordItem[] = [];
  for (const platform of ["Codeforces", "AtCoder"] as const) {
    const activity = (
      platform === "Codeforces" ? s.sources.cfActivity : s.sources.acActivity
    ).data;
    if (!activity) continue;
    const index = new Map<string, RecordItem>();
    for (const p of activity.problems) {
      const meta = (platform === "Codeforces" ? catalog.get(p.id) : null) || p;
      index.set(p.id, {
        ...meta,
        platform,
        key: platform + "/" + p.id,
        logs: [],
        first: false,
      });
    }
    for (const log of activity.submissions) {
      const row = index.get(log.problem);
      if (!row) continue;
      row.logs.push(log);
      if (ok(log.verdict) && row.accepted === undefined) {
        row.accepted = log.time;
        row.first = row.logs.length === 1;
      }
    }
    result.push(...index.values());
  }
  return result;
}
export function dayCounts(rows: RecordItem[], zone: string) {
  const counts = new Map<string, number>();
  rows.forEach((r) => {
    if (r.accepted) {
      const day = dayKey(r.accepted, zone);
      counts.set(day, (counts.get(day) || 0) + 1);
    }
  });
  return counts;
}
export function streaks(counts: Map<string, number>, today: string) {
  let current = 0,
    longest = 0,
    run = 0,
    prev = "";
  for (const key of [...counts.keys()].sort()) {
    if (key > today) continue;
    run = prev && shiftDay(prev, 1) === key ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = key;
  }
  let day = counts.has(today) ? today : shiftDay(today, -1);
  while (counts.has(day)) {
    current++;
    day = shiftDay(day, -1);
  }
  return { current, longest };
}
export function targetBand(rows: RecordItem[], minimum: number) {
  const recent = rows
    .filter((r) => r.platform === "Codeforces" && r.accepted && r.rating)
    .sort((a, b) => b.accepted! - a.accepted!)
    .slice(0, 15);
  const ratings = recent.map((r) => r.rating!).sort((a, b) => a - b);
  return Math.max(
    minimum,
    Math.min(3400, ratings[Math.floor(ratings.length / 2)] || 800),
  );
}
const foundations = [
  "implementation",
  "math",
  "greedy",
  "brute force",
  "sortings",
  "binary search",
  "two pointers",
  "number theory",
  "dp",
  "graphs",
];
export function analyze(
  rows: RecordItem[],
  pool: Problem[],
  lo: number,
  marks: Marks,
  clock = now(),
) {
  const cf = rows.filter((r) => r.platform === "Codeforces");
  const allTags = [
    ...new Set([
      ...foundations,
      ...pool.flatMap((p) => p.tags),
      ...cf.flatMap((p) => p.tags),
    ]),
  ].filter((t) => t !== "*special");
  return allTags.map((tag) => {
    const tagged = cf.filter((r) => r.tags.includes(tag));
    const within = tagged.filter(
      (r) => r.rating !== null && r.rating >= lo && r.rating <= lo + 100,
    );
    const solved = within.filter((r) => r.accepted);
    const misses = within.length - solved.length;
    const assisted = solved.filter((r) =>
      ["Hint", "Editorial"].includes(marks[r.key]),
    ).length;
    const first = solved.filter((r) => r.first).length;
    const available = pool.filter(
      (p) =>
        p.tags.includes(tag) &&
        p.rating !== null &&
        p.rating >= lo &&
        p.rating <= lo + 100,
    );
    const contestMiss = within.filter(
      (r) =>
        r.logs.some((l) => l.official) &&
        !r.logs.some((l) => l.official && ok(l.verdict)),
    ).length;
    const failed = within.reduce(
      (sum, r) =>
        sum +
        r.logs.filter(
          (l) => !ok(l.verdict) && (!r.accepted || l.time <= r.accepted),
        ).length,
      0,
    );
    const recent = solved.filter(
      (r) => r.accepted! >= clock - 30 * 86400,
    ).length;
    const previous = solved.filter(
      (r) =>
        r.accepted! < clock - 30 * 86400 && r.accepted! >= clock - 60 * 86400,
    ).length;
    const last = Math.max(0, ...tagged.map((r) => r.logs.at(-1)?.time || 0));
    let status = "Building coverage";
    if (!within.length)
      status = available.length ? "Unassessed" : "Outside target";
    else if (within.length >= 3 && misses >= 2 && misses / within.length >= 0.4)
      status = "Needs practice";
    else if (
      solved.length >= 3 &&
      assisted >= 2 &&
      assisted / solved.length >= 0.5
    )
      status = "Revisit independently";
    else if (
      solved.length >= 3 &&
      first / within.length >= 0.65 &&
      assisted / solved.length < 0.5
    )
      status = "Consistent";
    return {
      tag,
      status,
      tagged,
      within,
      solved,
      misses,
      assisted,
      first,
      failed,
      contestMiss,
      last,
      recent,
      previous,
      available,
    };
  });
}
export type Topic = ReturnType<typeof analyze>[number];
export function practice(topics: Topic[], rows: RecordItem[]) {
  const solved = new Set(
    rows
      .filter((r) => r.platform === "Codeforces" && r.accepted)
      .map((r) => r.id),
  );
  const attempted = new Set(
    rows.filter((r) => r.platform === "Codeforces").map((r) => r.id),
  );
  const priority: Record<string, number> = {
    "Needs practice": 0,
    "Revisit independently": 1,
    "Building coverage": 2,
    Unassessed: 3,
    Consistent: 4,
    "Outside target": 5,
  };
  const beginnerTopics = foundations.slice(0, 8);
  const beginnerBand = topics.some((t) =>
    t.available.some((p) => (p.rating ?? Infinity) <= 1200),
  );
  const sorted = [...topics].sort(
    (a, b) =>
      priority[a.status] - priority[b.status] ||
      b.misses - a.misses ||
      b.contestMiss - a.contestMiss ||
      (beginnerBand
        ? Number(beginnerTopics.includes(b.tag)) -
          Number(beginnerTopics.includes(a.tag))
        : 0) ||
      Number(foundations.includes(b.tag)) -
        Number(foundations.includes(a.tag)) ||
      a.solved.length - b.solved.length ||
      a.last - b.last,
  );
  const picks: { topic: Topic; problem: Problem; retry: boolean }[] = [];
  // Reserve one slot for an untried foundation when the other two already cover observed difficulties.
  const explore = sorted.find(
    (t) =>
      t.status === "Unassessed" &&
      beginnerTopics.includes(t.tag) &&
      t.available.length,
  );
  const ordered = explore
    ? [...sorted.slice(0, 2), explore, ...sorted.slice(2)]
    : sorted;
  for (const topic of ordered) {
    if (picks.some((p) => p.topic.tag === topic.tag)) continue;
    const tries = topic.within.filter((r) => !r.accepted);
    const candidates = [...tries, ...topic.available].filter(
      (p) => !solved.has(p.id) && !picks.some((s) => s.problem.id === p.id),
    );
    const problem = candidates[0];
    if (problem)
      picks.push({ topic, problem, retry: attempted.has(problem.id) });
    if (picks.length === 3) break;
  }
  return picks;
}
export function reason(t: Topic) {
  if (t.misses)
    return `${t.misses} of ${t.within.length} attempted still open in this band.`;
  if (t.assisted)
    return `${t.assisted} assisted solve${t.assisted === 1 ? "" : "s"} in this band.`;
  return t.within.length
    ? `${t.solved.length} solved in this band. Try another example.`
    : "First attempt in this rating band.";
}
export function download(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function calendar(events: Event[], stamp = now()) {
  const dt = (n: number) =>
    new Date(n * 1000)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const esc = (s: string) =>
    s
      .replaceAll("\\", "\\\\")
      .replaceAll("\n", "\\n")
      .replaceAll(",", "\\,")
      .replaceAll(";", "\\;");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AlgoTrail//Contest Calendar//EN",
    "CALSCALE:GREGORIAN",
  ];
  events.forEach((e) =>
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.platform}-${e.id}@algotrail`,
      `DTSTAMP:${dt(stamp)}`,
      `DTSTART:${dt(e.start)}`,
      `DTEND:${dt(e.start + e.duration)}`,
      `SUMMARY:${esc(e.name)}`,
      `URL:${e.url}`,
      "END:VEVENT",
    ),
  );
  lines.push("END:VCALENDAR");
  const encoder = new TextEncoder();
  return (
    lines
      .map((line) => {
        let out = "",
          length = 0;
        for (const ch of line) {
          const size = encoder.encode(ch).length;
          if (length + size > 75) {
            out += "\r\n ";
            length = 1;
          }
          out += ch;
          length += size;
        }
        return out;
      })
      .join("\r\n") + "\r\n"
  );
}
