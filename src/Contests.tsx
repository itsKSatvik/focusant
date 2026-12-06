import { useState } from "react";
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";
import {
  calendar,
  dateLabel,
  dayKey,
  download,
  num,
  ok,
  shiftDay,
  type Event,
  type Problem,
  type RecordItem,
  type Snapshot,
} from "./data";
import { Empty, Jump, Panel, type Prefs } from "./ui";
const names = ["Codeforces", "AtCoder", "CodeChef"];
function calendarFile(list: Event[]) {
  download(
    "algotrail-contests.ics",
    calendar(list),
    "text/calendar;charset=utf-8",
  );
}
function EventRows({
  events,
  zone,
  clock,
  canExport,
}: {
  events: Event[];
  zone: string;
  clock: number;
  canExport: boolean;
}) {
  return (
    <div>
      {events.map((e) => {
        const minutes = Math.max(0, Math.ceil((e.start - clock) / 60));
        const until =
          minutes > 1440
            ? Math.floor(minutes / 1440) +
              "d " +
              Math.floor((minutes % 1440) / 60) +
              "h"
            : minutes >= 60
              ? Math.floor(minutes / 60) + "h " + (minutes % 60) + "m"
              : minutes + "m";
        return (
          <article key={e.platform + e.id} className="event">
            <div className="dateblock">
              <small>{dateLabel(e.start, zone, { month: "short" })}</small>
              <b>{dateLabel(e.start, zone, { day: "2-digit" })}</b>
            </div>
            <div className="event-body">
              <div className="eventmeta">
                <span className={"platform " + e.platform}>{e.platform}</span>
                <span>
                  {e.rated === "See rules"
                    ? "Rating eligibility in rules"
                    : e.rated}
                </span>
              </div>
              <a href={e.url} target="_blank" rel="noreferrer">
                {e.name}
              </a>
              <p>
                {dateLabel(e.start, zone, {
                  weekday: "short",
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                })}{" "}
                · {Math.floor(e.duration / 3600)}h{" "}
                {Math.floor((e.duration % 3600) / 60)}m ·{" "}
                {minutes ? "in " + until : "in progress"}
              </p>
            </div>
            {canExport && (
              <button
                className="icon"
                aria-label={"Export " + e.name}
                title="Download calendar event"
                onClick={() => calendarFile([e])}
              >
                <CalendarPlus size={17} />
              </button>
            )}
          </article>
        );
      })}
      {!events.length && (
        <Empty>No upcoming contests match this selection.</Empty>
      )}
    </div>
  );
}
export function Contests({
  snapshot,
  rows,
  pool,
  clock,
  prefs,
  compact = false,
}: {
  snapshot: Snapshot;
  rows: RecordItem[];
  pool: Problem[];
  clock: number;
  prefs: Prefs;
  compact?: boolean;
}) {
  const zone = snapshot.config.timeZone,
    today = dayKey(clock, zone),
    s = snapshot.sources;
  const [site, setSite] = useState("All platforms"),
    [month, setMonth] = useState(today.slice(0, 7)),
    [day, setDay] = useState("");
  const events = [
    ...(s.cfEvents.data || []),
    ...(s.acEvents.data || []),
    ...(s.ccEvents.data || []),
  ]
    .filter(
      (e) =>
        e.start + e.duration > clock &&
        (site === "All platforms" || e.platform === site),
    )
    .sort((a, b) => a.start - b.start);
  const first = month + "-01",
    gridStart = shiftDay(
      first,
      -((new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7),
    );
  function move(n: number) {
    const d = new Date(first + "T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(d.toISOString().slice(0, 7));
    setDay("");
  }
  const list = compact
    ? events.slice(0, 3)
    : events.filter((e) => {
        const key = dayKey(e.start, zone);
        return day ? key === day : key.startsWith(month);
      });
  const cfRows = rows.filter((r) => r.platform === "Codeforces"),
    acRows = rows.filter((r) => r.platform === "AtCoder");
  const rounds = [
    ...(s.cfProfile.data?.history || []).map((r) => ({
      ...r,
      platform: "Codeforces",
      solved: s.cfActivity.data
        ? cfRows.filter(
            (p) =>
              p.contest === r.contest &&
              p.logs.some((l) => l.official && ok(l.verdict)),
          ).length
        : null,
    })),
    ...(s.acProfile.data || []).map((r) => ({
      ...r,
      platform: "AtCoder",
      solved: s.acActivity.data
        ? acRows.filter(
            (p) =>
              p.contest === r.contest &&
              p.logs.some(
                (l) =>
                  ok(l.verdict) && l.time >= (r.start || 0) && l.time < r.time,
              ),
          ).length
        : null,
    })),
  ];
  const known = new Set(
    rounds.filter((r) => r.platform === "Codeforces").map((r) => r.contest),
  );
  for (const p of cfRows) {
    const official = p.logs.find((l) => l.official);
    if (!official || known.has(p.contest)) continue;
    known.add(p.contest);
    rounds.push({
      platform: "Codeforces",
      contest: p.contest,
      name: "Codeforces contest " + p.contest,
      time: official.time,
      old: null,
      rating: null,
      rank: 0,
      solved: cfRows.filter(
        (r) =>
          r.contest === p.contest &&
          r.logs.some((l) => l.official && ok(l.verdict)),
      ).length,
    });
  }
  const availableRounds = rounds
    .filter((r) => site === "All platforms" || r.platform === site)
    .sort((a, b) => b.time - a.time);
  const solvedCF = new Set(cfRows.filter((r) => r.accepted).map((r) => r.id));
  const upsolve = pool
    .filter((p) => known.has(p.contest) && !solvedCF.has(p.id))
    .sort((a, b) => (a.rating ?? 9999) - (b.rating ?? 9999));
  return (
    <>
      {!compact && (
        <div className="toolbar">
          <label>
            Platform
            <select value={site} onChange={(e) => setSite(e.target.value)}>
              {["All platforms", ...names].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <span>All times in {zone}</span>
        </div>
      )}
      {prefs.calendar && (
        <Panel
          title={compact ? "Upcoming contests" : "Contest calendar"}
          detail={
            compact
              ? "Next across your three platforms · India time"
              : undefined
          }
          action={
            compact ? (
              <Jump to="contests">Calendar</Jump>
            ) : (
              prefs.export && (
                <button
                  className="outline"
                  disabled={!list.length}
                  onClick={() => calendarFile(list)}
                >
                  <Download size={14} /> Export selection
                </button>
              )
            )
          }
        >
          {!compact && (
            <>
              <div className="monthhead">
                <button
                  className="icon"
                  aria-label="Previous month"
                  onClick={() => move(-1)}
                >
                  <ChevronLeft size={18} />
                </button>
                <strong>
                  {dateLabel(Date.parse(first + "T12:00:00Z") / 1000, "UTC", {
                    month: "long",
                    year: "numeric",
                  })}
                </strong>
                <button
                  className="icon"
                  aria-label="Next month"
                  onClick={() => move(1)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
              <div className="monthgrid">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((k) => (
                  <span key={k}>{k}</span>
                ))}
                {Array.from({ length: 42 }, (_, i) => {
                  const d = shiftDay(gridStart, i);
                  const es = events.filter((e) => dayKey(e.start, zone) === d);
                  return (
                    <button
                      key={d}
                      disabled={!d.startsWith(month)}
                      aria-label={d + " · " + es.length + " contests"}
                      aria-pressed={day === d}
                      className={
                        (d === today ? "today " : "") +
                        (d === day ? "selected" : "")
                      }
                      onClick={() => setDay(day === d ? "" : d)}
                    >
                      {+d.slice(-2)}
                      <small>
                        {es.length ? "•".repeat(Math.min(es.length, 3)) : " "}
                      </small>
                    </button>
                  );
                })}
              </div>
              {day && (
                <button className="outline more" onClick={() => setDay("")}>
                  Show full month
                </button>
              )}
            </>
          )}
          <EventRows
            events={list}
            zone={zone}
            clock={clock}
            canExport={prefs.export}
          />
        </Panel>
      )}
      {!compact && prefs.performance && (
        <Panel
          title="Contest performance"
          detail="Codeforces official entries · AtCoder history and in-window task accepts"
        >
          <div className="scroll">
            <table className="listtable">
              <thead>
                <tr>
                  {[
                    "Contest",
                    "Date",
                    "Rank",
                    "Solved",
                    "Rating",
                    "Change",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {availableRounds.map((r) => (
                  <tr key={r.platform + r.contest}>
                    <td>
                      <a
                        href={
                          r.platform === "Codeforces"
                            ? "https://codeforces.com/contest/" + r.contest
                            : "https://atcoder.jp/contests/" + r.contest
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        {r.name}
                      </a>
                      <small>{r.platform}</small>
                    </td>
                    <td>{dateLabel(r.time, zone)}</td>
                    <td>{r.rank ? num(r.rank) : "—"}</td>
                    <td>{r.solved ?? "—"}</td>
                    <td>{r.rating ?? "—"}</td>
                    <td>
                      {r.rating !== null && r.old !== null
                        ? (r.rating - r.old >= 0 ? "+" : "") +
                          (r.rating - r.old)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!availableRounds.length && (
            <Empty>No contest history for this platform.</Empty>
          )}
        </Panel>
      )}
      {!compact &&
        prefs.upsolve &&
        site !== "CodeChef" &&
        site !== "AtCoder" && (
          <Panel
            title="Upsolving tracker"
            detail="Unsolved public problems from Codeforces contests you entered. New accepts clear on sync."
          >
            {upsolve.map((p) => (
              <div className="uprow" key={p.id}>
                <span>{p.id}</span>
                <a href={p.url} target="_blank" rel="noreferrer">
                  {p.name}
                </a>
                <b>{p.rating ?? "Unrated"}</b>
              </div>
            ))}
            {!upsolve.length && (
              <Empty>
                No open problems found in the synced contest catalog.
              </Empty>
            )}
          </Panel>
        )}
    </>
  );
}
