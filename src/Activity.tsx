import { useState } from "react";
import { ArrowUpRight, Download } from "lucide-react";
import {
  dateLabel,
  dayCounts,
  dayKey,
  download,
  now,
  num,
  shiftDay,
  streaks,
  type Marks,
  type RecordItem,
  type Snapshot,
} from "./data";
import { Empty, Jump, Panel, RatingChart, type Prefs } from "./ui";
export function Solves({
  rows,
  marks,
  setMarks,
  zone,
  compact = false,
}: {
  rows: RecordItem[];
  marks: Marks;
  setMarks: (m: Marks) => void;
  zone: string;
  compact?: boolean;
}) {
  const [limit, setLimit] = useState(20);
  const solved = rows
    .filter((r) => r.accepted)
    .sort((a, b) => b.accepted! - a.accepted!);
  function csv() {
    const field = (v: string) =>
      '"' + (/^[=+@\-\t\r]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"';
    const lines = [
      [
        "Platform",
        "Problem",
        "ID",
        "Rating",
        "First accepted (UTC)",
        "Topics",
        "Assistance",
        "URL",
      ],
      ...solved.map((r) => [
        r.platform,
        r.name,
        r.id,
        String(r.rating ?? ""),
        new Date(r.accepted! * 1000).toISOString(),
        r.tags.join(", "),
        marks[r.key] || "",
        r.url,
      ]),
    ];
    download(
      "algotrail-solves.csv",
      lines.map((line) => line.map(field).join(",")).join("\r\n"),
      "text/csv;charset=utf-8",
    );
  }
  return (
    <Panel
      title="Recent solves"
      detail={
        compact
          ? "Latest distinct accepted problems"
          : "Distinct problems · first accepted submission"
      }
      action={
        compact ? (
          <Jump to="activity">View all</Jump>
        ) : (
          <button className="outline" onClick={csv}>
            <Download size={14} /> CSV
          </button>
        )
      }
    >
      {solved.length ? (
        <div className="scroll">
          <table className="listtable">
            <thead>
              <tr>
                <th>Problem</th>
                <th>Platform</th>
                <th>Rating</th>
                <th>Solved</th>
                {!compact && <th>How you solved it</th>}
              </tr>
            </thead>
            <tbody>
              {solved.slice(0, compact ? 5 : limit).map((r) => (
                <tr key={r.key}>
                  <td>
                    <a href={r.url} target="_blank" rel="noreferrer">
                      {r.name} <ArrowUpRight size={12} />
                    </a>
                    <small>{r.id}</small>
                  </td>
                  <td>{r.platform}</td>
                  <td>{r.rating || "—"}</td>
                  <td>{dateLabel(r.accepted!, zone)}</td>
                  {!compact && (
                    <td>
                      <select
                        aria-label={"Assistance for " + r.name}
                        value={marks[r.key] || ""}
                        onChange={(e) =>
                          setMarks({ ...marks, [r.key]: e.target.value })
                        }
                      >
                        <option value="">Unmarked</option>
                        {["Independent", "Hint", "Editorial"].map((a) => (
                          <option key={a}>{a}</option>
                        ))}
                      </select>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No distinct solves in this selection.</Empty>
      )}
      {!compact && limit < solved.length && (
        <button className="outline more" onClick={() => setLimit(limit + 30)}>
          Show more solves
        </button>
      )}
    </Panel>
  );
}
export function Activity({
  snapshot,
  rows,
  prefs,
  marks,
  setMarks,
  compact = false,
}: {
  snapshot: Snapshot;
  rows: RecordItem[];
  prefs: Prefs;
  marks: Marks;
  setMarks: (m: Marks) => void;
  compact?: boolean;
}) {
  const zone = snapshot.config.timeZone;
  const [platform, setPlatform] = useState("All platforms"),
    [period, setPeriod] = useState("All time"),
    [unit, setUnit] = useState("Daily");
  const all = rows.filter(
    (r) => platform === "All platforms" || r.platform === platform,
  );
  const today = dayKey(now(), zone);
  const start =
    period === "Today"
      ? today
      : shiftDay(
          today,
          1 - ({ "7 days": 7, "30 days": 30, "365 days": 365 }[period] || 1),
        );
  const inPeriod = (t: number) =>
    period === "All time" || dayKey(t, zone) >= start;
  const filtered = all.filter((r) => r.accepted && inPeriod(r.accepted));
  const counts = dayCounts(filtered, zone),
    historyCounts = dayCounts(all, zone),
    streak = streaks(historyCounts, today);
  const logs = all.flatMap((r) => r.logs).filter((l) => inPeriod(l.time));
  const verdicts = new Map<string, number>();
  const labels: Record<string, string> = {
    OK: "Accepted",
    AC: "Accepted",
    WRONG_ANSWER: "Wrong answer",
    WA: "Wrong answer",
    TIME_LIMIT_EXCEEDED: "Time limit",
    TLE: "Time limit",
    RUNTIME_ERROR: "Runtime error",
    RE: "Runtime error",
    COMPILATION_ERROR: "Compile error",
    CE: "Compile error",
  };
  logs.forEach((l) => {
    const group = labels[l.verdict] || l.verdict;
    verdicts.set(group, (verdicts.get(group) || 0) + 1);
  });
  const todayIndex = new Date(today + "T00:00:00Z").getUTCDay();
  const heatStart = shiftDay(today, -(16 * 7 + ((todayIndex + 6) % 7)));
  const heatDays = Array.from(
    {
      length:
        Math.round((Date.parse(today) - Date.parse(heatStart)) / 86400000) + 1,
    },
    (_, i) => shiftDay(heatStart, i),
  );
  const first =
    period === "All time" ? [...counts.keys(), today].sort()[0] : start;
  const buckets = new Map<string, number>();
  const bucket = (d: string) =>
    unit === "Monthly"
      ? d.slice(0, 7)
      : unit === "Weekly"
        ? shiftDay(d, -(new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7)
        : d;
  const chartStart =
    period === "All time"
      ? [
          first,
          shiftDay(
            today,
            unit === "Daily" ? -29 : unit === "Weekly" ? -83 : -364,
          ),
        ].sort()[1]
      : first;
  for (let d = chartStart; d <= today; d = shiftDay(d, 1)) {
    const b = bucket(d);
    buckets.set(b, (buckets.get(b) || 0) + (counts.get(d) || 0));
  }
  const max = Math.max(1, ...buckets.values());
  const dist = new Map<number, number>();
  filtered
    .filter((r) => r.rating)
    .forEach((r) => dist.set(r.rating!, (dist.get(r.rating!) || 0) + 1));
  const cf = snapshot.sources.cfProfile.data,
    ac = snapshot.sources.acProfile.data || [];
  const series = [
    { name: "Codeforces", history: cf?.history || [] },
    { name: "AtCoder", history: ac },
  ]
    .filter((s) => platform === "All platforms" || platform === s.name)
    .map((s) => ({ ...s, history: s.history.filter((r) => inPeriod(r.time)) }));
  return (
    <>
      {!compact && (
        <div className="toolbar">
          <label>
            Platform
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
            >
              {["All platforms", "Codeforces", "AtCoder"].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Period
            <select value={period} onChange={(e) => setPeriod(e.target.value)}>
              {["Today", "7 days", "30 days", "365 days", "All time"].map(
                (p) => (
                  <option key={p}>{p}</option>
                ),
              )}
            </select>
          </label>
        </div>
      )}
      <div className="split">
        {prefs.daily && (
          <Panel
            title="Solving activity"
            detail={chartStart + " — " + today + " · distinct solves"}
            action={
              <select
                aria-label="Activity grouping"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              >
                {["Daily", "Weekly", "Monthly"].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            }
          >
            <div className="barplot" aria-label={unit + " solving activity"}>
              {[...buckets].map(([d, n]) => (
                <div
                  key={d}
                  className="bar-slot"
                  title={d + " · " + n + " solved"}
                >
                  <i style={{ height: (100 * n) / max + "%" }} />
                </div>
              ))}
            </div>
            <div className="axis">
              <span>{chartStart}</span>
              <span>Peak {max === 1 && !filtered.length ? 0 : max}</span>
              <span>{today}</span>
            </div>
          </Panel>
        )}
        {prefs.ratings && (
          <Panel
            title="Rating progression"
            detail="Rated contests · official ratings"
          >
            <RatingChart series={series} zone={zone} />
          </Panel>
        )}
      </div>
      {!compact && (
        <>
          <div className="split">
            {prefs.heat && (
              <Panel
                title="Activity heatmap"
                detail="Recent 17 weeks · Monday at the top"
              >
                <div className="heatgrid">
                  {heatDays.map((d) => (
                    <i
                      key={d}
                      className={"scale" + Math.min(4, counts.get(d) || 0)}
                      title={d + " · " + (counts.get(d) || 0) + " solved"}
                    />
                  ))}
                </div>
                <div className="axis">
                  <span>{heatStart}</span>
                  <span>{today}</span>
                </div>
              </Panel>
            )}
            <Panel
              title="Submission verdicts"
              detail={num(logs.length) + " judged submissions"}
            >
              <div className="bars">
                {[...verdicts]
                  .sort((a, b) => b[1] - a[1])
                  .map(([v, n]) => (
                    <div key={v}>
                      <span>{v}</span>
                      <b style={{ width: (100 * n) / logs.length + "%" }} />
                      <strong>{n}</strong>
                    </div>
                  ))}
                {!logs.length && <Empty>No submissions in this period.</Empty>}
              </div>
            </Panel>
          </div>
          <div className="split">
            {prefs.distribution && (
              <Panel
                title="Rating distribution"
                detail="Distinct solves with a published Codeforces rating"
              >
                <div className="bars">
                  {[...dist]
                    .sort((a, b) => a[0] - b[0])
                    .map(([r, n]) => (
                      <div key={r}>
                        <span>{r}</span>
                        <b
                          style={{
                            width: (100 * n) / Math.max(...dist.values()) + "%",
                          }}
                        />
                        <strong>{n}</strong>
                      </div>
                    ))}
                  {!dist.size && (
                    <Empty>No rated Codeforces solves in this selection.</Empty>
                  )}
                </div>
              </Panel>
            )}
            <Panel
              title="Personal records"
              detail="Lifetime · selected platforms"
            >
              <dl className="facts">
                {platform !== "AtCoder" && (
                  <div>
                    <dt>Peak Codeforces rating</dt>
                    <dd>{cf?.peak ?? "—"}</dd>
                  </div>
                )}
                {platform !== "Codeforces" && (
                  <div>
                    <dt>Peak AtCoder rating</dt>
                    <dd>
                      {ac.some((r) => r.rating !== null)
                        ? Math.max(...ac.map((r) => r.rating ?? 0))
                        : "—"}
                    </dd>
                  </div>
                )}
                {series.map((s) => {
                  const history = s.name === "AtCoder" ? ac : cf?.history || [];
                  return (
                    <div key={s.name}>
                      <dt>Best rank · {s.name}</dt>
                      <dd>
                        {history.length
                          ? num(Math.min(...history.map((r) => r.rank)))
                          : "—"}
                      </dd>
                    </div>
                  );
                })}
                {prefs.streak && (
                  <div>
                    <dt>Longest solving streak</dt>
                    <dd>{streak.longest} days</dd>
                  </div>
                )}
              </dl>
            </Panel>
          </div>
        </>
      )}
      {prefs.recent && (
        <Solves
          rows={filtered}
          zone={zone}
          marks={marks}
          setMarks={setMarks}
          compact={compact}
        />
      )}
    </>
  );
}
