import { useEffect, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { dateLabel, type Round } from "./data";
export function useSaved<T>(key: string, initial: T): [T, (v: T) => void] {
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") ?? initial;
    } catch {
      return initial;
    }
  };
  const [value, set] = useState<T>(read);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Private browsing can disable storage. */
    }
  }, [key, value]);
  return [value, set];
}
export function Panel({
  title,
  detail,
  action,
  children,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panelhead">
        <div>
          <h2>{title}</h2>
          {detail && <p>{detail}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Jump({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a className="jump" href={"#" + to}>
      {children} <ChevronRight size={15} />
    </a>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
export const features = {
  ratings: "Rating progression",
  daily: "Solving graph",
  heat: "Activity heatmap",
  streak: "Solving streak",
  recent: "Recent solves",
  topics: "Topic analysis",
  distribution: "Rating distribution",
  performance: "Contest performance",
  calendar: "Contest calendar",
  export: "Calendar export",
  upsolve: "Upsolving tracker",
};
export type Prefs = Record<keyof typeof features, boolean>;
export const initialPrefs = Object.fromEntries(
  Object.keys(features).map((k) => [k, k !== "upsolve"]),
) as Prefs;
export function RatingChart({
  series,
  zone,
}: {
  series: { name: string; history: Round[] }[];
  zone: string;
}) {
  const points = series
    .flatMap((s) => s.history)
    .filter((r) => r.rating !== null);
  if (!points.length) return <Empty>No rated rounds in this period.</Empty>;
  const times = points.map((r) => r.time),
    values = points.map((r) => r.rating!);
  const low = Math.floor(Math.min(...values) / 100) * 100,
    high = Math.max(low + 100, Math.ceil(Math.max(...values) / 100) * 100);
  const start = Math.min(...times),
    end = Math.max(...times);
  const x = (t: number) =>
    end === start ? 310 : 48 + ((t - start) * 540) / (end - start);
  const y = (rating: number) => 128 - ((rating - low) * 105) / (high - low);
  return (
    <>
      <svg
        className="plot"
        viewBox="0 0 620 158"
        role="img"
        aria-label="Contest ratings plotted against contest date"
      >
        {[low, (high + low) / 2, high].map((v) => (
          <g key={v}>
            <line x1="48" x2="590" y1={y(v)} y2={y(v)} />
            <text x="3" y={y(v) + 4}>
              {v}
            </text>
          </g>
        ))}
        {series.map((s) => {
          const valid = s.history
            .filter((r) => r.rating !== null)
            .sort((a, b) => a.time - b.time);
          const color = s.name === "AtCoder" ? "#c38b41" : "#4f825e";
          return (
            <g key={s.name}>
              <polyline
                fill="none"
                stroke={color}
                strokeWidth="3"
                points={valid
                  .map((r) => x(r.time) + "," + y(r.rating!))
                  .join(" ")}
              />
              {valid.map((r) => (
                <circle
                  key={r.contest}
                  cx={x(r.time)}
                  cy={y(r.rating!)}
                  r="4.5"
                  fill={color}
                >
                  <title>
                    {s.name} · {r.name} · {r.rating}
                  </title>
                </circle>
              ))}
            </g>
          );
        })}
        <text x="48" y="151">
          {dateLabel(start, zone)}
        </text>
        {start !== end && (
          <text textAnchor="end" x="590" y="151">
            {dateLabel(end, zone)}
          </text>
        )}
      </svg>
      <div className="legend">
        {series.map((s) => (
          <span key={s.name}>
            <i className={s.name === "AtCoder" ? "gold" : "green"} />
            {s.name}
          </span>
        ))}
      </div>
    </>
  );
}
