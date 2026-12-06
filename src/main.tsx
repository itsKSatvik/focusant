import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity as Pulse,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  CircleCheck,
  Compass,
  Flame,
  Flag,
  LayoutDashboard,
  Menu,
  Moon,
  Mountain,
  RefreshCw,
  Settings2,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import { Activity } from "./Activity";
import { Contests } from "./Contests";
import { Topics } from "./Topics";
import {
  dateLabel,
  dayCounts,
  dayKey,
  now,
  records,
  streaks,
  targetBand,
  type Marks,
  type Snapshot,
} from "./data";
import { features, initialPrefs, Panel, useSaved, type Prefs } from "./ui";
import "./style.css";
const nav = [
  { id: "overview", name: "Overview", icon: LayoutDashboard },
  { id: "topics", name: "Topic analysis", icon: Compass },
  { id: "activity", name: "Practice activity", icon: Pulse },
  { id: "contests", name: "Contest calendar", icon: CalendarDays },
  { id: "settings", name: "Preferences", icon: Settings2 },
];
const getPage = () =>
  nav.find((n) => n.id === location.hash.slice(1))?.id || "overview";
const sourceNames: Record<string, string> = {
  cfProfile: "Codeforces ratings",
  cfActivity: "Codeforces submissions",
  catalog: "Codeforces problem catalog",
  acProfile: "AtCoder history",
  acActivity: "AtCoder Problems submissions",
  cfEvents: "Codeforces calendar",
  acEvents: "AtCoder calendar",
  ccEvents: "CodeChef calendar",
};
function Dashboard({
  s,
  reload,
  busy,
  message,
}: {
  s: Snapshot;
  reload: () => void;
  busy: boolean;
  message: string;
}) {
  const [page, setPage] = useState(getPage),
    [open, setOpen] = useState(false),
    [clock, setClock] = useState(now);
  const [theme, setTheme] = useSaved("algotrail.theme", "light");
  const [saved, setPrefs] = useSaved<Prefs>("algotrail.features", initialPrefs);
  const prefs = { ...initialPrefs, ...saved };
  const [marks, setMarks] = useSaved<Marks>(
    "algotrail.marks." + s.config.codeforces + "." + s.config.atcoder,
    {},
  );
  const [target, setTarget] = useSaved(
    "algotrail.target." + s.config.codeforces,
    0,
  );
  const rows = useMemo(() => records(s), [s]);
  const zone = s.config.timeZone,
    lo = target || targetBand(rows, s.config.targetFloor);
  const pool = s.sources.catalog.data || [],
    ready = !!s.sources.cfActivity.data && !!s.sources.catalog.data;
  const solved = rows.filter((r) => r.accepted),
    counts = dayCounts(rows, zone),
    today = dayKey(clock, zone),
    streak = streaks(counts, today);
  const cf = s.sources.cfProfile.data,
    ac = (s.sources.acProfile.data || [])
      .filter((r) => r.rating !== null)
      .sort((a, b) => b.time - a.time);
  const sources = Object.entries(s.sources);
  const issues = sources.filter(
    ([, v]) => v.error || !v.updated || clock - v.updated > 86400,
  );
  const latest = Math.max(0, ...sources.map(([, v]) => v.updated || 0));
  const repository = import.meta.env.VITE_REPOSITORY;
  useEffect(() => {
    const changed = () => {
      setPage(getPage());
      setOpen(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    document.title =
      (nav.find((n) => n.id === page)?.name || "Overview") + " · AlgoTrail";
  }, [page]);
  useEffect(() => {
    const id = setInterval(() => setClock(now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  const topicProps = { rows, pool, lo, setLo: setTarget, marks, zone, ready };
  const activityProps = { snapshot: s, rows, prefs, marks, setMarks };
  const contestProps = { snapshot: s, rows, pool, clock, prefs };
  const profileData =
    !!s.sources.cfActivity.data || !!s.sources.acActivity.data;
  const stats = [
    {
      name: "Codeforces rating",
      value: cf?.rating ?? "—",
      foot:
        cf?.peak != null
          ? "Peak " + cf.peak + " · " + (cf.rank || "")
          : "Awaiting rated round",
      Icon: TrendingUp,
      color: "forest",
      to: "activity",
    },
    {
      name: "AtCoder rating",
      value: ac[0]?.rating ?? "—",
      foot:
        s.config.atcoder +
        " · " +
        ac.length +
        " rated round" +
        (ac.length === 1 ? "" : "s"),
      Icon: Flag,
      color: "amber",
      to: "contests",
    },
    {
      name: "Problems solved",
      value: profileData ? solved.length : "—",
      foot: (counts.get(today) || 0) + " first solves today",
      Icon: CircleCheck,
      color: "blue",
      to: "activity",
    },
    ...(prefs.streak
      ? [
          {
            name: "Current streak",
            value: profileData ? streak.current : "—",
            foot: "Personal best · " + streak.longest + " days",
            Icon: Flame,
            color: "clay",
            to: "activity",
          },
        ]
      : []),
  ];
  return (
    <div className="shell">
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to content
      </a>
      <header className="mobilehead">
        <a className="brand" href="#overview">
          <img src="./assets/favicon.svg" alt="" />
          Algo<span>Trail</span>
        </a>
        <button
          className="icon"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </header>
      {open && (
        <button
          className="backdrop"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={"sidebar " + (open ? "opened" : "")}>
        <a className="brand" href="#overview" onClick={() => setOpen(false)}>
          <img src="./assets/favicon.svg" alt="" />
          Algo<span>Trail</span>
        </a>
        <nav aria-label="Dashboard">
          {nav.slice(0, 4).map((n) => (
            <a
              key={n.id}
              className={page === n.id ? "active" : ""}
              href={"#" + n.id}
              aria-current={page === n.id ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <n.icon size={19} />
              {n.name}
            </a>
          ))}
        </nav>
        <div className="bottom">
          <nav>
            <a
              className={page === "settings" ? "active" : ""}
              href="#settings"
              onClick={() => setOpen(false)}
            >
              <Settings2 size={18} /> Preferences
            </a>
          </nav>
          <a
            className="profile"
            href={"https://codeforces.com/profile/" + s.config.codeforces}
            target="_blank"
            rel="noreferrer"
          >
            <span className="avatar">KS</span>
            <span>
              <strong>{s.config.codeforces}</strong>
              <small>Codeforces profile</small>
            </span>
            <ArrowUpRight size={14} />
          </a>
        </div>
      </aside>
      <main id="main" tabIndex={-1}>
        <div className="pagehead">
          <div>
            <p className="dateline">
              {dateLabel(clock, zone, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
            <h1>
              {page === "overview"
                ? "Practice dashboard"
                : nav.find((n) => n.id === page)?.name}
            </h1>
          </div>
          <div className="headtools">
            <button
              className="icon"
              aria-label={
                "Use " + (theme === "light" ? "dark" : "light") + " theme"
              }
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <button className="outline" onClick={reload} disabled={busy}>
              <RefreshCw size={15} className={busy ? "spin" : ""} />
              {busy ? "Checking…" : "Refresh"}
            </button>
          </div>
        </div>
        {message && (
          <div role="status" className="notice">
            {message}
          </div>
        )}
        {issues.length > 0 && (
          <div className="notice">
            <a href="#settings">
              {issues.length} data feed{issues.length === 1 ? "" : "s"} delayed
              · View sync status
            </a>
          </div>
        )}
        {page === "overview" && (
          <>
            <section className="hero">
              <div className="heroart" />
              <div className="herocontent">
                <p>
                  <Mountain size={16} /> Codeforces practice band
                </p>
                <h2>
                  {lo}
                  <span>–</span>
                  {lo + 100} rated
                </h2>
                <div className="hero-links">
                  <a
                    className="solid"
                    href={prefs.topics ? "#topics" : "#activity"}
                  >
                    {prefs.topics ? "Explore topics" : "View activity"}
                    <ArrowRight size={16} />
                  </a>
                  <a href="#contests">
                    Calendar <ChevronRight size={15} />
                  </a>
                </div>
              </div>
            </section>
            <div className="statgrid">
              {stats.map(({ name, value, foot, Icon, color, to }) => (
                <a className="stat" href={"#" + to} key={name}>
                  <div>
                    <span className={"stat-icon " + color}>
                      <Icon size={17} />
                    </span>
                    <span>{name}</span>
                  </div>
                  <strong>
                    {value}
                    {name === "Current streak" && (
                      <em> day{value === 1 ? "" : "s"}</em>
                    )}
                  </strong>
                  <small>{foot}</small>
                </a>
              ))}
            </div>
            {prefs.topics && <Topics {...topicProps} compact />}
            <Contests {...contestProps} compact />
            <Activity {...activityProps} compact />
          </>
        )}
        {page === "topics" &&
          (prefs.topics ? (
            <Topics {...topicProps} />
          ) : (
            <Panel title="Topic analysis is hidden">
              <a href="#settings">Enable topic analysis in Preferences</a>
            </Panel>
          ))}
        {page === "activity" && <Activity {...activityProps} />}
        {page === "contests" && <Contests {...contestProps} />}
        {page === "settings" && (
          <div className="split settings-grid">
            <Panel
              title="Dashboard preferences"
              detail="Settings and solve annotations are saved in this browser."
            >
              <div className="settingrow">
                <label htmlFor="band">
                  Practice band
                  <small>Adaptive uses your last 15 rated solves.</small>
                </label>
                <select
                  id="band"
                  value={target}
                  onChange={(e) => setTarget(+e.target.value)}
                >
                  <option value={0}>Adaptive</option>
                  {Array.from({ length: 27 }, (_, i) => 800 + 100 * i).map(
                    (n) => (
                      <option key={n} value={n}>
                        {n}–{n + 100}
                      </option>
                    ),
                  )}
                </select>
              </div>
              {Object.entries(features).map(([k, label]) => (
                <label className="settingrow" key={k}>
                  {label}
                  <input
                    type="checkbox"
                    checked={prefs[k as keyof Prefs]}
                    onChange={(e) =>
                      setPrefs({ ...prefs, [k]: e.target.checked })
                    }
                  />
                </label>
              ))}
            </Panel>
            <div className="rightstack">
              <Panel title="Connected profiles">
                <div className="profile-link">
                  <span>Codeforces</span>
                  <a
                    href={
                      "https://codeforces.com/profile/" + s.config.codeforces
                    }
                  >
                    {s.config.codeforces} ↗
                  </a>
                </div>
                <div className="profile-link">
                  <span>AtCoder</span>
                  <a href={"https://atcoder.jp/users/" + s.config.atcoder}>
                    {s.config.atcoder} ↗
                  </a>
                </div>
              </Panel>
              <Panel
                title="Sync status"
                detail="Scheduled every six hours. Refresh loads the latest published snapshot."
              >
                {sources.map(([k, v]) => (
                  <div key={k} className="feed">
                    <span
                      className={
                        "dot " +
                        (v.error || !v.updated || clock - v.updated > 86400
                          ? "warn"
                          : "")
                      }
                    />
                    <div>
                      <strong>{sourceNames[k]}</strong>
                      <small>
                        {v.updated
                          ? dateLabel(v.updated, zone, {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Awaiting first sync"}
                        {v.error ? " · Fetch failed" : ""}
                      </small>
                    </div>
                  </div>
                ))}
                {repository ? (
                  <a
                    className="outline more"
                    href={
                      "https://github.com/" +
                      repository +
                      "/actions/workflows/pages.yml"
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    Run sync on GitHub <ArrowUpRight size={14} />
                  </a>
                ) : (
                  <p className="empty">
                    Run a fresh sync from the AlgoTrail workflow in your
                    repository.
                  </p>
                )}
              </Panel>
            </div>
          </div>
        )}
        <footer>
          <span>
            <CheckCheck size={14} />
            {latest
              ? "Snapshot " +
                dateLabel(latest, zone, {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Awaiting sync"}
          </span>
          <span>{zone}</span>
        </footer>
      </main>
    </div>
  );
}
function App() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null),
    [busy, setBusy] = useState(true),
    [message, setMessage] = useState("");
  const load = useCallback(async (manual = false) => {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(
        import.meta.env.BASE_URL + "data/dashboard.json",
        { cache: "no-store" },
      );
      if (!res.ok) throw Error("Could not load snapshot");
      const data: Snapshot = await res.json();
      if (data.version !== 1 || !data.sources?.cfActivity)
        throw Error("Invalid snapshot");
      setSnapshot(data);
      if (manual) setMessage("Loaded the latest published snapshot.");
    } catch {
      setMessage(
        "Could not load the dashboard snapshot. Check your connection and retry.",
      );
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return snapshot ? (
    <Dashboard
      s={snapshot}
      reload={() => void load(true)}
      busy={busy}
      message={message}
    />
  ) : (
    <div className="loading">
      <img src="./assets/favicon.svg" alt="" />
      <h1>AlgoTrail</h1>
      <p>{message || "Loading your dashboard…"}</p>
      {!busy && (
        <button className="outline" onClick={() => void load()}>
          Retry
        </button>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
