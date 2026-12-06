import { useState } from "react";
import { ArrowUpRight, Crosshair, Layers3 } from "lucide-react";
import {
  analyze,
  dateLabel,
  practice,
  reason,
  title,
  type Marks,
  type Problem,
  type RecordItem,
  type Topic,
} from "./data";
import { Empty, Jump, Panel } from "./ui";
export function Picks({ items }: { items: ReturnType<typeof practice> }) {
  return (
    <Panel
      title="Next problems"
      detail="One pick per topic in your target band"
    >
      {items.length ? (
        items.map(({ topic, problem, retry }) => (
          <article className="pick" key={problem.id}>
            <div className="small-label">
              <span className="topic-dot" />
              {title(topic.tag)}
              <span className="rating-pill">{problem.rating}</span>
            </div>
            <a
              className="problem-name"
              href={problem.url}
              target="_blank"
              rel="noreferrer"
            >
              {problem.name}
              <ArrowUpRight size={15} />
            </a>
            <p>
              {retry ? "Retry · " : ""}
              {reason(topic)}
            </p>
          </article>
        ))
      ) : (
        <Empty>
          Recommendations need a synced Codeforces problem catalog and
          submission history.
        </Empty>
      )}
    </Panel>
  );
}
function Matrix({
  topics,
  lo,
  compact,
  onSelect,
}: {
  topics: Topic[];
  lo: number;
  compact: boolean;
  onSelect: (t: string, d: number) => void;
}) {
  const ratings = Array.from(
    { length: 6 },
    (_, i) => Math.max(800, lo - 200) + i * 100,
  );
  return (
    <div className="scroll">
      <table className="matrix">
        <thead>
          <tr>
            <th>Topic</th>
            {ratings.map((v) => (
              <th
                className={v === lo || v === lo + 100 ? "target" : ""}
                key={v}
              >
                {v}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {topics.slice(0, compact ? 6 : topics.length).map((t) => (
            <tr key={t.tag}>
              <th>{title(t.tag)}</th>
              {ratings.map((r) => {
                const count = t.tagged.filter(
                  (p) => p.rating === r && p.accepted,
                ).length;
                return (
                  <td key={r}>
                    <button
                      className={"cell scale" + Math.min(count, 4)}
                      aria-label={
                        title(t.tag) + ", " + r + " rated, " + count + " solved"
                      }
                      onClick={() => onSelect(t.tag, r)}
                    >
                      {count || "·"}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Topics({
  rows,
  pool,
  lo,
  setLo,
  marks,
  zone,
  compact = false,
  ready,
}: {
  rows: RecordItem[];
  pool: Problem[];
  lo: number;
  setLo: (v: number) => void;
  marks: Marks;
  zone: string;
  compact?: boolean;
  ready: boolean;
}) {
  const topics = analyze(rows, pool, lo, marks);
  const picks = ready ? practice(topics, rows) : [];
  const [cell, setCell] = useState<{ tag: string; rating: number } | null>(
    null,
  );
  const [filter, setFilter] = useState("");
  const [signalFilter, setSignalFilter] = useState("All signals");
  const [tag, setTag] = useState("");
  const active =
    topics.find((t) => t.tag === tag) || picks[0]?.topic || topics[0];
  const filtered = topics.filter((t) =>
    title(t.tag).toLowerCase().includes(filter.toLowerCase()),
  );
  const selected = cell
    ? topics
        .find((t) => t.tag === cell.tag)
        ?.tagged.filter((p) => p.rating === cell.rating)
    : [];
  const signals = filtered
    .filter((t) => signalFilter === "All signals" || t.status === signalFilter)
    .sort((a, b) => b.misses - a.misses || b.within.length - a.within.length);
  return (
    <>
      <div className="split topics-grid">
        <Panel
          title="Topic × difficulty"
          detail="Distinct Codeforces solves by problem rating"
          action={
            compact ? <Jump to="topics">Explore</Jump> : <Layers3 size={18} />
          }
        >
          {!ready ? (
            <Empty>Waiting for Codeforces data.</Empty>
          ) : (
            <>
              <div className="matrix-tools">
                <span className="small-label">
                  <Crosshair size={14} /> Target band
                </span>
                <select
                  aria-label="Target rating band"
                  value={lo}
                  onChange={(e) => setLo(+e.target.value)}
                >
                  {Array.from({ length: 27 }, (_, i) => 800 + i * 100).map(
                    (n) => (
                      <option key={n} value={n}>
                        {n}–{n + 100}
                      </option>
                    ),
                  )}
                </select>
              </div>
              {!compact && (
                <input
                  className="search"
                  placeholder="Find a topic"
                  aria-label="Find a topic"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
              )}
              <Matrix
                topics={filtered}
                lo={lo}
                compact={compact}
                onSelect={(tag, rating) => setCell({ tag, rating })}
              />
              <div className="matrixfoot">
                <span>Distinct solves</span>
                <div className="legend">
                  Fewer
                  {[0, 1, 2, 3, 4].map((i) => (
                    <i key={i} className={"swatch scale" + i} />
                  ))}
                  More
                </div>
              </div>
              {cell && (
                <div className="drill">
                  <div className="flex items-center justify-between gap-3">
                    <strong>
                      {title(cell.tag)} · {cell.rating}
                    </strong>
                    <button onClick={() => setCell(null)}>Close</button>
                  </div>
                  {selected?.length ? (
                    selected.map((p) => (
                      <a
                        key={p.id}
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {p.name}{" "}
                        <small>{p.accepted ? "Solved" : "Attempted"}</small>
                      </a>
                    ))
                  ) : (
                    <p>No attempts at this rating.</p>
                  )}
                </div>
              )}
            </>
          )}
        </Panel>
        <div className="rightstack">
          <Picks items={picks} />
          {!compact && ready && active && (
            <Panel
              title="Topic evidence"
              detail={lo + "–" + (lo + 100) + " rated · lifetime attempts"}
            >
              <select
                aria-label="Inspect topic"
                value={active.tag}
                onChange={(e) => setTag(e.target.value)}
              >
                {topics.map((t) => (
                  <option key={t.tag} value={t.tag}>
                    {title(t.tag)}
                  </option>
                ))}
              </select>
              <h3 className="evidence-status">{active.status}</h3>
              <p>{reason(active)}</p>
              <dl className="facts">
                {[
                  [
                    "Solved / attempted",
                    active.solved.length + " / " + active.within.length,
                  ],
                  [
                    "First submission accepted",
                    active.first + " / " + active.within.length,
                  ],
                  ["Failed submissions before AC", active.failed],
                  ["Unsolved in contest window", active.contestMiss],
                  ["Marked assisted", active.assisted],
                  [
                    "Solves in last / prior 30 days",
                    active.recent + " / " + active.previous,
                  ],
                  [
                    "Last attempt · any rating",
                    active.last ? dateLabel(active.last, zone) : "—",
                  ],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <details>
                <summary>How topic labels work</summary>
                <p>
                  Needs practice requires at least 3 attempts, 2 open problems
                  and 40% still open in the band. Consistent requires 3 solves
                  and first-try acceptance on at least 65% of attempts. Assisted
                  solves can flag a topic for an independent retry. Unassessed
                  means no attempts in this band. Outside target means no
                  attempts or catalog candidates here.
                </p>
              </details>
            </Panel>
          )}
        </div>
      </div>
      {!compact && ready && (
        <Panel
          title="Topic signals"
          detail={
            lo +
            "–" +
            (lo + 100) +
            " rated · each multi-tag problem contributes to each of its topics"
          }
          action={
            <select
              aria-label="Filter topic signals"
              value={signalFilter}
              onChange={(e) => setSignalFilter(e.target.value)}
            >
              {[
                "All signals",
                "Needs practice",
                "Building coverage",
                "Consistent",
                "Revisit independently",
                "Unassessed",
                "Outside target",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          }
        >
          <div className="scroll">
            <table className="listtable">
              <thead>
                <tr>
                  {[
                    "Topic",
                    "Signal",
                    "Solved / tried",
                    "Still open",
                    "First-try AC",
                    "Last practised",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {signals.map((t) => (
                  <tr key={t.tag}>
                    <td>{title(t.tag)}</td>
                    <td>{t.status}</td>
                    <td>
                      {t.solved.length} / {t.within.length}
                    </td>
                    <td>{t.misses}</td>
                    <td>
                      {t.within.length
                        ? Math.round((100 * t.first) / t.within.length) + "%"
                        : "—"}
                    </td>
                    <td>{t.last ? dateLabel(t.last, zone) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!signals.length && <Empty>No topics match these filters.</Empty>}
        </Panel>
      )}
    </>
  );
}
